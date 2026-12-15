// ─────────────────────────────────────────────────────────────
//  RIVER RAPIDS 3D — Zone 7 (Emerald Wilds), slot 40.
//
//  A capybara on a bamboo raft runs a jungle river, seen from behind the raft. The current carries
//  it down; you steer left and right (← →, A D, or the ◀ ▶ buttons on a phone) between the boulders.
//  A rock flips the raft (a life: you start again at the last flag); a bank bumps you off and slows
//  you (never a life). Mangoes, flags and close shaves score; reach the landing to finish the river.
//  15 rivers, each longer, faster and rockier, the banks closer together.
//
//  The rules live in world.js (shared with check.mjs, test.mjs and bench.mjs); this file draws them.
//  The river's bends (world.js bendAt) push the raft to the outside; the raft follows them. Gameplay
//  randomness comes only from s.rng (Daily Challenge); Math.random is for spray and leaves only.
// ─────────────────────────────────────────────────────────────
import { runGame, roundRect, clamp } from '../../assets/js/engine.js';
import { drawCapy, restingFace } from './capy.js';
import { drawIcemanCameo } from '../../assets/js/iceman-cameo.js';
import { islandW, forkAt, fastAt, FORK_FROM, BOOST_T, BOOST_WAIT, RiverSim, makeRiver, bendAt as riverBend, lineAt, TONGUE_W, TONGUE_FROM, EDDY_FROM, halfAt, roomTo, logAt, crocAt, CROC_LEN, LUNGE, FINAL_LEVEL, PR, PL, LOG_FROM, CROC_FROM, POOL_FROM, FALL_FROM } from './world.js';

const W = 480, H = 720;
const HORIZON = 250;                 // screen y of the far water
const RAFT_Y = 610;                  // screen y of the water under the raft
const CAM_H = 4.6;                   // the camera's height above the water (m) …
const BACK = 7;                      // … and how far behind the raft (m)
const F = (RAFT_Y - HORIZON) * BACK / CAM_H;   // pixels per metre at 1 m from the camera
const FAR = 170;                     // how far ahead the river is drawn (m)
const ARRIVE_T = 1.6;                // seconds drifting in to the landing
const PANEL = 96;                    // height of the touch buttons when they sit on the picture
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const hash = (n) => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
const mix = (a, b, t) => `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;

/** The river's bends, for the eye only: how far the river has swung across by z (m). */
const bendAt = (r, z) => riverBend(r, z);

// Original music: racing down a jungle river (assets/js/audio.js 'jungle' kit, 'rapids' chords).
const _ = null;
const TUNE = [
  64, _, 67, _, 71, _, 69, 67,   64, _, 67, _, 72, _, 71, 69,
  67, _, 71, _, 74, _, 72, 71,   69, _, 66, _, 62, _, _, _,
  64, _, 67, _, 71, _, 74, _,    72, _, 71, _, 67, _, 64, _,
  62, _, 66, _, 69, _, 67, 66,   63, _, 66, _, 71, _, _, _,
];
const MUSIC = { bpm: 164, style: 'rapids', kit: 'jungle', melody: TUNE };   // fast: it is the rapids

const CAPY = 1.6;   // the capybara is drawn this much bigger than life, so her face reads on a phone
const LEVEL_INFO = {
  1: 'Steer with ← → (or ◀ ▶). Hold both for a BOOST. Miss the rocks, pass the flags, reach the landing.',
  2: 'Close shaves score! Slip past a rock with only a hand\'s width to spare.',
  [LOG_FROM]: 'Logs drift across the river. Watch which way they roll and pass behind them.',
  4: 'Slack eddies behind the rocks by the banks slow you and draw you in. Bends push you to the outside.',
  [TONGUE_FROM]: 'Ride the tongues! The smooth dark V of fast water scores while you are in it.',
  [CROC_FROM]: 'Crocodiles! Two eyes by the bank means one is about to lunge out. Keep wide of it.',
  [POOL_FROM]: 'Whirlpools drag you in. Paddle hard away from the swirl, or it sucks you under.',
  [FORK_FROM]: 'The river forks round an island! The safe channel is calm; the FAST channel is quicker and rockier, with golden mangoes.',
  [FALL_FROM]: 'A waterfall! Shoot the chute where the water runs smooth, not over the rocks.',
};

runGame({
  id: 'river-rapids',
  width: W, height: H,
  lives: 3,
  extend: { maxH: 900, topShare: 0 },
  finalLevel: FINAL_LEVEL,
  bonusLevels: [],
  comboWindow: 4,
  comboStep: 3,
  maxMultiplier: 5,
  music: MUSIC,
  levelName: 'River',
  levelTitle: (level) => `River ${level}`,
  winTitle: 'You ran every river!',
  clearText: 'SAFE AT THE LANDING!',
  levelInfo: (level) => LEVEL_INFO[level] || 'Faster water, more rocks, narrower banks.',
  titleHint: 'Steer between the boulders. A rock flips the raft; a bank only bumps it.',
  create: (shell) => new RiverRapids(shell),
});

// ── Sounds (all synthesised) ─────────────────────────────────
const SFX = {
  water: (S, k) => S.noise({ dur: 0.34, vol: 0.02 + 0.03 * k, freq: 700 + 900 * k, to: 500 + 600 * k, type: 'bandpass' }),
  paddle: (S, pan) => { S.noise({ dur: 0.18, vol: 0.09, freq: 1300, to: 500, type: 'bandpass', pan }); S.tone({ freq: 180, to: 120, dur: 0.1, type: 'sine', vol: 0.05, pan }); },
  bank: (S, pan) => { S.noise({ dur: 0.25, vol: 0.14, freq: 500, type: 'lowpass', pan }); S.tone({ freq: 140, to: 80, dur: 0.18, type: 'triangle', vol: 0.12, pan }); },
  flip: (S) => { S.noise({ dur: 0.9, vol: 0.22, freq: 2400, to: 300, type: 'bandpass' }); S.tone({ freq: 300, to: 90, dur: 0.5, type: 'sawtooth', vol: 0.08 }); S.noise({ dur: 0.5, vol: 0.12, freq: 400, type: 'lowpass', delay: 0.15 }); },
  flag: (S) => [0, 4, 7, 12].forEach((d, i) => S.tone({ freq: S.note(72 + d), dur: 0.22, type: 'triangle', vol: 0.09, delay: i * 0.06 })),
  hoot: (S) => { [0, 0.16, 0.3].forEach((d, i) => S.tone({ freq: S.note(76 + (i % 2 ? 3 : 0)), to: S.note(84), dur: 0.12, type: 'triangle', vol: 0.05, delay: d })); },   // a monkey on the bank
  fruit: (S, k = 0) => { S.noise({ dur: 0.05, vol: 0.08, freq: 2000, type: 'bandpass' }); S.tone({ freq: S.note(79 + Math.min(k, 8)), dur: 0.2, type: 'sine', vol: 0.12, delay: 0.02 }); },
  shave: (S, pan) => { S.noise({ dur: 0.3, vol: 0.1, freq: 3000, to: 900, type: 'bandpass', pan }); S.tone({ freq: S.note(84), to: S.note(91), dur: 0.15, type: 'sine', vol: 0.06, delay: 0.05 }); },
  win: (S) => [0, 4, 7, 12, 16, 19, 24].forEach((d, i) => S.tone({ freq: S.note(67 + d), dur: 0.3, type: 'triangle', vol: 0.1, delay: i * 0.07 })),
  snap: (S, pan) => { S.noise({ dur: 0.12, vol: 0.2, freq: 900, type: 'bandpass', pan }); S.tone({ freq: 90, to: 50, dur: 0.2, type: 'square', vol: 0.1, pan, delay: 0.03 }); },
  lunge: (S, pan) => { S.noise({ dur: 0.5, vol: 0.12, freq: 600, to: 1800, type: 'bandpass', pan }); S.tone({ freq: 70, to: 110, dur: 0.4, type: 'sawtooth', vol: 0.05, pan }); },
  thud: (S) => { S.tone({ freq: 110, to: 55, dur: 0.25, type: 'triangle', vol: 0.2 }); S.noise({ dur: 0.2, vol: 0.12, freq: 300, type: 'lowpass' }); },
  gurgle: (S, pan) => [0, 0.08, 0.17].forEach((d) => S.tone({ freq: 220 + Math.random() * 160, to: 120, dur: 0.09, type: 'sine', vol: 0.05, delay: d, pan })),
  falls: (S) => { S.noise({ dur: 1.1, vol: 0.2, freq: 1600, to: 400, type: 'bandpass' }); [0, 5, 9].forEach((d, i) => S.tone({ freq: S.note(76 + d), dur: 0.2, type: 'triangle', vol: 0.08, delay: 0.25 + i * 0.07 })); },
  tongue: (S) => { S.noise({ dur: 0.4, vol: 0.1, freq: 2400, to: 3800, type: 'bandpass' }); S.tone({ freq: S.note(79), to: S.note(86), dur: 0.2, type: 'triangle', vol: 0.06 }); },
  eddy: (S) => S.tone({ freq: 300, to: 200, dur: 0.35, type: 'sine', vol: 0.06 }),
  boost: (S) => { S.noise({ dur: 0.5, vol: 0.14, freq: 900, to: 3000, type: 'bandpass' }); S.tone({ freq: S.note(67), to: S.note(79), dur: 0.25, type: 'square', vol: 0.05 }); S.tone({ freq: S.note(74), to: S.note(86), dur: 0.3, type: 'triangle', vol: 0.07, delay: 0.08 }); },
  bird: (S, pan) => { const b = 1800 + Math.random() * 900; [0, 0.1, 0.18].forEach((d, i) => S.tone({ freq: b + i * 250, to: b + 500, dur: 0.07, type: 'sine', vol: 0.025, delay: d, pan })); },
};

class RiverRapids {
  constructor(s) {
    this.s = s; this.t = 0; this.spray = []; this.leaves = []; this.waterT = 0; this.ambT = 2;
    this.touchSeen = false;
    this.layout();
    this.startLevel(1);
  }
  sfx(name, ...a) { try { SFX[name](this.s.sound, ...a); } catch { /* no audio */ } }

  startLevel(level) {
    this.level = level;
    this.river = makeRiver(level, this.s.rng);
    this.sim = new RiverSim(this.river);
    this.arrive = 0; this.flawless = true; this.shaved = new Set(); this.nuts = 0;
    this.camX = this.sim.p.x; this.lastDir = 0; this.lean = 0;
    this.mood = null; this.face = 'calm'; this.faceT = 0; this.blinkT = 3; this.strokeK = 0;
    this.flip = null;
    // (owner's play-test, 15 Dec 2026: "not much happening") the river's wildlife: fish leaping across the
    // water as the raft comes near (pass under one as it comes down and the capybara snatches it: points),
    // birds crossing the sky, and monkeys in the bank trees who cheer, hoot and throw a banana into the water
    let seq = this.level * 7919 + Math.floor(this.river.len * 13);   // (its own dice, so the seeded river's stay as they were)
    const rng = () => hash(seq++), len = this.river.len;
    this.fish = [];
    for (let z = 40 + rng() * 20; z < len - 25; z += 26 + rng() * 22) this.fish.push({ z, side: rng() < 0.5 ? -1 : 1, t: -1, got: false, k: 0.8 + rng() * 0.5 });
    this.monkeys = [];
    for (let z = 30 + rng() * 30; z < len - 20; z += 45 + rng() * 40) this.monkeys.push({ z, side: rng() < 0.5 ? -1 : 1, seen: false, t: 0, ph: rng() * 6 });
    this.birds = []; this.birdT = 2;
  }
  onLifeLost() { this.sim.reset(); this.camX = this.sim.p.x; this.flawless = false; this.spray = []; this.drop = 0; this.flip = null; this.mood = null; this.setMood('soggy', 2.2, 4); for (const f of this.fish) if (f.z > this.sim.p.z) { f.t = -1; f.got = false; } }

  /** Show a mood on the capybara's face for t seconds (a stronger one isn't cut short by a weaker). */
  setMood(face, t, prio = 1) {
    if (this.mood && this.mood.t > 0 && this.mood.prio > prio) return;
    this.mood = { face, t, prio };
  }
  /** Her face this frame: a mood while it lasts, else focused while steering hard, else calm; and her blinks. */
  readFace(dt) {
    const p = this.sim.p, r = this.river;
    // a rock dead ahead in the next half second: scared
    for (let i = this.sim.next; i < r.rocks.length && r.rocks[i].z < p.z + p.v * 0.5; i++) {
      const o = r.rocks[i], eta = Math.max(0, (o.z - p.z) / p.v);
      if (o.z > p.z && roomTo(o, p.x + p.vx * eta, o.z) < 0.1) { this.setMood('scared', 0.35, 3); break; }
    }
    if (p.pool) this.setMood('scared', 0.3, 3);
    if (this.mood && (this.mood.t -= dt) <= 0) this.mood = null;
    const face = this.mood ? this.mood.face : restingFace(p.steer, p.om);
    if (face !== this.face) { this.face = face; this.faceT = 0; } else this.faceT += dt;
    if ((this.blinkT -= dt) <= -0.12) this.blinkT = 2 + Math.random() * 3;
    if (p.steer) this.strokeK = (this.strokeK + dt * 2.4) % 1;
  }
  onAction() { /* the controls are read each step (keys and touch) */ }

  // ── Layout and input ─────────────────────────────────────────
  touchUI() { return this.s.coarse || this.touchSeen; }
  layout() {
    const band = this.s.bands?.bottom || 0, inBand = band >= 150;
    const cy = inBand ? H + band * 0.5 : H - PANEL / 2, r = inBand ? 50 : 42;
    // kept 30 px clear of the screen's side edges: iPhones start their own swipes there
    this.ctl = { left: { x: 30 + r, y: cy, r }, right: { x: W - 30 - r, y: cy, r } };
  }
  onBandsChange() { this.layout(); }
  onPointerMove() { if (this.s.coarse) this.touchSeen = true; }
  /** Which buttons fingers rest on (the engine lets go of fingers a phone forgot to report lifting). */
  buttons() {
    const on = { left: false, right: false }, C = this.ctl;
    for (const q of this.s.input.pointers.values()) {
      for (const k of ['left', 'right']) if (Math.hypot(q.x - C[k].x, q.y - C[k].y) < C[k].r + 30) on[k] = true;
    }
    return on;
  }
  readDir() {
    const i = this.s.input, tb = this.btnOn = this.touchUI() ? this.buttons() : { left: false, right: false };
    const left = i.isDown('left') || tb.left, right = i.isDown('right') || tb.right;
    this.boostKey = (left && right) || i.isDown('up');               // both oars at once (or ↑ / W): a boost
    return (right ? 1 : 0) - (left ? 1 : 0);
  }

  // ── Play ─────────────────────────────────────────────────────
  update(dt) {
    const s = this.s, sim = this.sim, p = sim.p, L = this.level;
    this.t += dt;
    this.drift(dt);
    if (this.arrive > 0) {                                   // drifting in to the landing
      p.v = Math.max(0, p.v - 9 * dt); p.z += p.v * dt; p.vx *= 0.95;
      this.follow(dt); this.readFace(dt);
      if ((this.arrive -= dt) <= 0) s.completeLevel();
      return;
    }
    const dir = this.readDir();
    if (dir !== this.lastDir) { if (dir) this.sfx('paddle', -dir * 0.6); this.lastDir = dir; }
    for (const e of sim.step(dir, dt, this.boostKey)) {
      if (e.type === 'bank') {
        s.resetCombo(); this.sfx('bank', e.side * 0.7); s.fx.shake(4, 0.2); this.setMood('ouch', 0.5, 3);
        this.splash(e.side > 0 ? W * 0.7 : W * 0.3, RAFT_Y - 10, 14, '#d9f5f0');
      } else if (e.type === 'fall') {
        this.drop = 0.7; this.sfx('falls'); s.fx.shake(5, 0.3); this.setMood('thrill', 1.4, 2);
        s.award(40 * L, W / 2, RAFT_Y - 180, { chain: true, color: '#7dd3fc', size: 22 });
        s.fx.text(W / 2, RAFT_Y - 215, 'SHOT THE FALLS!', { color: '#bae6fd', size: 20, life: 1 });
        this.splash(W / 2, RAFT_Y - 10, 40, '#f0fdff');
      } else if (e.type === 'croc') {
        this.sfx('lunge', e.hazard.side * 0.7); this.setMood('scared', 1, 3);
      } else if (e.type === 'flip') {
        if (e.hazard?.kind === 'croc') this.sfx('snap', e.hazard.side * 0.5);
        if (e.hazard?.kind === 'log') this.sfx('thud');
        this.sfx('flip'); s.fx.shake(9, 0.4); s.fx.flash('#bfe9ff');
        // the raft rolls right over, and the capybara is thrown off into the water
        this.flip = { t: 0, dir: e.hazard?.side ? -e.hazard.side : (p.vx >= 0 ? 1 : -1), splashed: false };
        this.splash(W / 2, RAFT_Y - 20, 50, '#e0fbff');
        s.fx.text(W / 2, RAFT_Y - 150, { croc: 'SNAP!', pool: 'SUCKED UNDER!', fall: 'OVER THE ROCKS!', log: 'LOGGED!' }[e.hazard?.kind] || 'FLIPPED!', { color: '#fca5a5', size: 30, life: 1.2 });
        return s.hurt();
      } else if (e.type === 'flag') {
        s.award(50 * L, W / 2, RAFT_Y - 170, { chain: true, color: '#86efac', size: 22 });
        this.sfx('flag');
      } else if (e.type === 'boost') {
        s.fx.text(W / 2, RAFT_Y - 250, 'BOOST!', { color: '#fde047', size: 26, life: 0.8 }); s.fx.shake(3, 0.2);
        this.sfx('boost'); this.setMood('thrill', BOOST_T, 2);
        for (const sd of [-1, 1]) this.splash(W / 2 + sd * 120, RAFT_Y + 10, 14, '#e0fbff');
      } else if (e.type === 'fork') {
        const fast = e.way === 'fast';
        s.fx.text(W / 2, RAFT_Y - 240, fast ? 'FAST WATER!' : 'SAFE CHANNEL', { color: fast ? '#fbbf24' : '#86efac', size: fast ? 24 : 18, life: 1.1 });
        if (fast) { this.sfx('tongue'); this.setMood('thrill', 1.5, 2); }
      } else if (e.type === 'forkout') {
        if (e.way === 'fast') {
          s.award(60 * L, W / 2, RAFT_Y - 210, { chain: true, color: '#fbbf24', size: 22 });
          s.fx.text(W / 2, RAFT_Y - 245, 'SHOT THE FAST WATER!', { color: '#fde68a', size: 20, life: 1.1 });
          s.unlock('fastwater');
        }
      } else if (e.type === 'fruit') {
        s.award((e.fruit.gold ? 75 : 25) * L, W / 2, RAFT_Y - 120, { chain: true, color: e.fruit.gold ? '#facc15' : '#fdba74', size: e.fruit.gold ? 22 : 20 });
        this.setMood(e.fruit.gold ? 'thrill' : 'happy', 0.8, 2);
        this.sfx('fruit', this.nuts++);
        this.splash(W / 2, RAFT_Y - 50, 8, '#fb923c');
      } else if (e.type === 'finish') {
        this.arrive = ARRIVE_T; this.setMood('cheer', 99, 5);
        s.award(200 * L, W / 2, RAFT_Y - 200, { chain: true, color: '#fde047', size: 26 });
        if (this.flawless) { s.award(100 * L, W / 2, RAFT_Y - 240, { chain: false, color: '#fef08a' }); s.unlock('clean'); }
        s.unlock('landing');
        if (L === FINAL_LEVEL) s.unlock('allrivers');
        this.sfx('win');
      }
    }
    this.closeShaves();
    this.wildlife(dt);
    this.readWater(dt);
    this.readFace(dt);
    this.follow(dt);
    this.soundscape(dt);
    // spray off the raft's sides
    if (Math.random() < 0.4 + p.v / 60) this.splash(W / 2 + (Math.random() < 0.5 ? -1 : 1) * 58, RAFT_Y - 4, 1, '#ecfeff');
  }

  /** Riding a tongue scores as it goes; an eddy's slack water is named the first time you drift into it. */
  readWater(dt) {
    const s = this.s, w = this.sim.p.water, L = this.level;
    if (w?.tongue) {
      if (this.onTongue !== w.tongue) { this.onTongue = w.tongue; this.setMood('thrill', 1.2, 2); this.tongueT = 0; s.fx.text(W / 2, RAFT_Y - 230, 'RIDE THE TONGUE!', { color: '#5eead4', size: 20, life: 0.9 }); this.sfx('tongue'); }
      if ((this.tongueT += dt) >= 0.5) { this.tongueT -= 0.5; s.award(5 * L, W / 2, RAFT_Y - 190, { chain: true, color: '#5eead4', size: 14 }); }
    } else this.onTongue = null;
    if (w?.eddy && this.inEddy !== w.eddy) { this.inEddy = w.eddy; s.fx.text(W / 2, RAFT_Y - 200, 'EDDY', { color: '#bae6fd', size: 16, life: 0.7 }); this.sfx('eddy'); }
    if (w?.pillow && this.pillowed !== w.pillow) { this.pillowed = w.pillow; this.splash(W / 2 + Math.sign(w.pillow.x - this.sim.p.x) * 60, RAFT_Y - 20, 10, '#f0fdff'); }
  }

  /** The water you read: tongues of smooth fast water (with chevrons running down them) and eddies' swirls. */
  drawWater(ctx) {
    const r = this.river, p = this.sim.p, z0 = p.z - BACK + 1, z1 = p.z + FAR * 0.6;
    for (const t of r.tongues) {
      if (t.z1 < z0 || t.z0 > z1) continue;
      const a = Math.max(t.z0, z0), b = Math.min(t.z1, z1), L = [], R = [];
      for (let z = a; z <= b; z += 1) {
        const taper = Math.min(1, (z - t.z0) / 6, (t.z1 - z) / 4), x = lineAt(r, z), hw = TONGUE_W * (0.4 + 0.6 * taper);
        const l = this.project(x - hw, 0, z), rr = this.project(x + hw, 0, z);
        if (l && rr) { L.push(l); R.push(rr); }
      }
      if (L.length < 2) continue;
      ctx.fillStyle = 'rgba(8,70,80,.55)'; ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
      for (const q of L) ctx.lineTo(q[0], q[1]);
      for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(153,246,228,.55)'; ctx.lineWidth = 1.5;
      const ph = (this.t * 14) % 4;
      for (let z = Math.ceil((a - ph) / 4) * 4 + ph; z < b; z += 4) {   // chevrons racing down the tongue
        const x = lineAt(r, z), c = this.project(x, 0, z), l = this.project(x - TONGUE_W * 0.6, 0, z - 1.2), rr = this.project(x + TONGUE_W * 0.6, 0, z - 1.2);
        if (!c || !l || !rr) continue;
        ctx.lineWidth = Math.max(1, c[2] * 0.06); ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(rr[0], rr[1]); ctx.stroke();
      }
    }
    for (const f of r.forks) {                                      // fast water: whitecaps racing down the fast channel
      if (f.z1 < z0 || f.z0 > z1) continue;
      const ph = (this.t * 22) % 2.5;
      for (let z = Math.ceil((Math.max(f.z0, z0) - ph) / 2.5) * 2.5 + ph; z < Math.min(f.z1, z1); z += 2.5) {
        const w = islandW(f, z), h = halfAt(r, z), side = -f.side;
        for (let k = 0; k < 3; k++) {
          const u = hash(Math.round((z - ph) / 2.5) * 5 + k), x = side * (w + 0.3 + u * (h - w - 0.6));
          const a = this.project(x - 0.35, 0, z), b = this.project(x + 0.35, 0, z + 0.6);
          if (!a || !b) continue;
          ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = Math.max(1, a[2] * 0.08); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        }
      }
    }
    for (const e of r.eddies) {
      if (e.z1 < z0 || e.z0 > z1) continue;
      // an eddy is a ring on the water: drawn as projected points so it lies flat in perspective
      const zc = (e.z0 + e.z1) / 2, hz = (e.z1 - e.z0) / 2;
      const ring = (k, a0, a1) => { const pts = []; for (let i = 0; i <= 20; i++) { const a = a0 + (a1 - a0) * i / 20, q = this.project(e.x + Math.cos(a) * e.w * k, 0, zc + Math.sin(a) * hz * k); if (q) pts.push(q); } return pts; };
      const rim = ring(1, 0, TAU);
      if (rim.length < 12) continue;
      ctx.fillStyle = 'rgba(12,74,90,.42)'; ctx.beginPath(); rim.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(224,242,254,.7)'; ctx.lineWidth = Math.max(1, rim[0][2] * 0.07); ctx.stroke();
      for (let i = 0; i < 3; i++) {                                 // foam lines turning slowly upstream
        const a0 = this.t * 1.6 * Math.sign(e.x || 1) + i * 2.1, arc = ring(0.3 + 0.22 * i, a0, a0 + 2.2);
        if (arc.length < 2) continue;
        ctx.strokeStyle = 'rgba(240,253,250,.75)'; ctx.beginPath(); arc.forEach((q, j) => (j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.stroke();
      }
    }
  }

  /** A rock passed with less than 0.45 m to spare: a close shave. */
  closeShaves() {
    const s = this.s, p = this.sim.p, r = this.river;
    for (let i = Math.max(0, this.sim.next - 2); i < r.rocks.length && r.rocks[i].z < p.z + 1; i++) {
      const o = r.rocks[i];
      if (this.shaved.has(o) || Math.abs(o.z - p.z) > 0.3) continue;
      const room = roomTo(o, p.x, p.z);
      if (room >= 0 && room < 0.45) {
        this.shaved.add(o);
        s.award(15 * this.level, W / 2 + Math.sign(o.x - p.x) * 90, RAFT_Y - 90, { chain: true, color: '#67e8f9' });
        s.fx.text(W / 2 + Math.sign(o.x - p.x) * 90, RAFT_Y - 120, 'CLOSE!', { color: '#a5f3fc', size: 18, life: 0.7 });
        this.sfx('shave', Math.sign(o.x - p.x) * 0.6);
        if (this.shaved.size >= 5) s.unlock('shaves');
        this.setMood('phew', 1, 2);
      }
    }
  }

  follow(dt) {
    const p = this.sim.p;
    this.camX += (p.x - this.camX) * Math.min(1, 8 * dt);
    this.lean += (clamp(p.vx / 7, -1, 1) - this.lean) * Math.min(1, 10 * dt);
  }
  soundscape(dt) {
    const p = this.sim.p;
    if (p.pool && (this.gurgleT = (this.gurgleT || 0) - dt) <= 0) { this.gurgleT = 0.35; this.sfx('gurgle', clamp((p.pool.x - p.x) / 4, -1, 1)); }
    if ((this.waterT -= dt) <= 0) { this.waterT = 0.3; this.sfx('water', clamp((p.v - 10) / 10, 0, 1)); }
    if ((this.ambT -= dt) <= 0) { this.ambT = 1.5 + Math.random() * 3; this.sfx('bird', Math.random() * 1.6 - 0.8); }
  }
  splash(x, y, n, col) {
    for (let i = 0; i < n; i++) this.spray.push({ x: x + (Math.random() - 0.5) * 30, y, vx: (Math.random() - 0.5) * 200, vy: -60 - Math.random() * 200, r: 1.5 + Math.random() * 3, life: 0.6 + Math.random() * 0.3, col });
  }
  idle(dt) { this.t += dt; this.drift(dt); }
  /** Fish, monkeys and birds: they come alive as the raft nears. A leaping fish can be snatched. */
  wildlife(dt) {
    const p = this.sim.p, s = this.s, L = this.level;
    for (const f of this.fish) {
      if (f.t < 0 && f.z - p.z < 11 && f.z > p.z) { f.t = 0; f.x0 = f.side * (halfAt(this.river, f.z) - 0.6); f.x1 = -f.x0 * 0.4; }
      if (f.t >= 0 && f.t < 1.6) {
        f.t += dt;
        const k = f.t / 1.1, h = 4 * 2.2 * k * (1 - k);              // a 2.2 m arc over 1.1 s
        f.x = lerp(f.x0, f.x1, Math.min(1, k)); f.h = Math.max(0, h);
        if (!f.got && k > 0.15 && k < 1 && Math.abs(f.z - p.z) < 1.4 && Math.abs(f.x - p.x) < 1.3 && f.h < 2) {
          f.got = true; f.t = 2;
          s.award(30 * L, W / 2, RAFT_Y - 140, { chain: true, color: '#7dd3fc', size: 20 });
          s.fx.text(W / 2, RAFT_Y - 175, 'CAUGHT A FISH!', { color: '#bae6fd', size: 18, life: 0.9 });
          this.setMood('happy', 0.9, 2); this.sfx('fruit', this.nuts++);
        }
        if (f.t >= 1.1 && !f.splash) { f.splash = true; const q = this.project(f.x1, 0, f.z); if (q) this.splash(q[0], q[1], 6, '#e0fbff'); }
      }
    }
    for (const m of this.monkeys) {
      if (!m.seen && m.z - p.z < 30 && m.z > p.z) { m.seen = true; m.t = 0; if (Math.random() < 0.6) this.sfx('hoot'); }
      if (m.seen) m.t += dt;
    }
    if ((this.birdT -= dt) <= 0) {
      this.birdT = 5 + Math.random() * 7;
      const dir = Math.random() < 0.5 ? -1 : 1;
      this.birds.push({ x: dir > 0 ? -40 : W + 40, y: 60 + Math.random() * (HORIZON - 120), dir, v: 70 + Math.random() * 60, ph: Math.random() * 6, kind: Math.random() < 0.5 ? 'toucan' : 'egret' });
    }
    for (const b of this.birds) { b.x += b.dir * b.v * dt; b.ph += dt * 9; }
    this.birds = this.birds.filter((b) => b.x > -60 && b.x < W + 60);
  }
  drift(dt) {
    if (this.flip) {
      this.flip.t += dt;
      if (!this.flip.splashed && this.flip.t > 0.55) { this.flip.splashed = true; this.splash(W / 2 + this.flip.dir * 110, RAFT_Y - 30, 30, '#e0fbff'); }
    }
    if (this.drop > 0) this.drop = Math.max(0, this.drop - dt);
    for (const c of this.spray) { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 500 * dt; c.life -= dt; }
    if (this.spray.length) this.spray = this.spray.filter((c) => c.life > 0);
  }

  // ── Drawing ──────────────────────────────────────────────────
  /** Screen position and scale of a point (x across, y up, z down the river), or null behind the camera. */
  project(x, y, z) {
    const p = this.sim.p, d = z - (p.z - BACK);
    if (d < 0.8) return null;
    const sc = F / d;
    return [W / 2 + (x + bendAt(this.river, z) - bendAt(this.river, p.z) - this.camX) * sc, HORIZON + (CAM_H - y) * sc, sc, d];
  }

  render(ctx) {
    const s = this.s, band = s.bands?.bottom || 0, bottom = H + band, p = this.sim.p;
    this.drawSky(ctx);
    for (const b of this.birds || []) this.drawBird(ctx, b);
    this.drawRiver(ctx, bottom);
    this.drawWater(ctx);
    // everything on the river, far to near
    const z0 = p.z - BACK + 1, z1 = p.z + FAR, list = [], r = this.river;
    for (const o of r.rocks) if (o.z > z0 && o.z < z1) list.push({ z: o.z, f: () => this.drawRock(ctx, o) });
    for (const h of r.hazards) if (h.z > z0 && h.z < z1) list.push({ z: h.z + (h.kind === 'pool' ? 3 : 0), f: () => this['draw_' + h.kind](ctx, h) });
    for (const q of r.fruit) if (!q.got && q.z > z0 && q.z < z1) list.push({ z: q.z, f: () => this.drawMango(ctx, q) });
    for (const f of r.flags) if (f.z > z0 && f.z < z1) list.push({ z: f.z, f: () => this.drawFlag(ctx, f) });
    for (const q of this.fish || []) if (q.t >= 0 && q.t < 1.1 && !q.got && q.z > z0 && q.z < z1) list.push({ z: q.z - 0.1, f: () => this.drawFish(ctx, q) });
    for (const m of this.monkeys || []) if (m.z > z0 && m.z < z1) list.push({ z: m.z - 0.2, f: () => this.drawMonkey(ctx, m) });
    for (const f of r.forks) {
      if (f.z0 + 3 > z0 && f.z0 < z1) list.push({ z: f.z0 + 3, f: () => this.drawForkSign(ctx, f) });
      for (let z = Math.ceil(Math.max(f.z0, z0) / 5) * 5; z < Math.min(f.z1, z1); z += 5) list.push({ z: z + 0.5, f: () => this.drawIslandTree(ctx, f, z) });
    }
    if (r.len > z0 && r.len < z1 + 40) list.push({ z: r.len + 6, f: () => this.drawLanding(ctx) });
    for (let z = Math.ceil(z0 / 9) * 9; z < z1; z += 9) for (const side of [-1, 1]) list.push({ z: z + hash(z * 7 + side) * 6, f: () => this.drawTree(ctx, z, side) });
    list.sort((a, b) => b.z - a.z);
    for (const it of list) it.f();
    this.drawRaft(ctx);
    for (const c of this.spray) { ctx.globalAlpha = clamp(c.life * 2, 0, 1); ctx.fillStyle = c.col; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    this.drawSpeed(ctx, bottom);
    this.drawHud(ctx);
    if (this.touchUI()) this.drawButtons(ctx);
  }

  drawSky(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 10);
    g.addColorStop(0, '#1d5e5a'); g.addColorStop(0.55, '#6fb3a0'); g.addColorStop(1, '#d8eecf');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, HORIZON + 10);
    // far jungle hills, drifting with the bends
    const sway = (bendAt(this.river, this.sim.p.z + 400) - bendAt(this.river, this.sim.p.z)) * 4;
    for (const [col, base, amp, k] of [['#4d8b76', HORIZON - 40, 30, 0.012], ['#2f6b55', HORIZON - 14, 22, 0.02]]) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, HORIZON + 10);
      for (let x = 0; x <= W; x += 12) { const wx = x - sway * (k * 40); ctx.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(wx * k + 1.3)) - amp * 0.4 * Math.sin(wx * k * 2.7)); }
      ctx.lineTo(W, HORIZON + 10); ctx.closePath(); ctx.fill();
    }
    // mist over the water
    const m = ctx.createLinearGradient(0, HORIZON - 30, 0, HORIZON + 20);
    m.addColorStop(0, 'rgba(230,245,235,0)'); m.addColorStop(1, 'rgba(230,245,235,.55)');
    ctx.fillStyle = m; ctx.fillRect(0, HORIZON - 30, W, 50);
  }

  /** The water and the banks, in strips from the far end to the raft. */
  drawRiver(ctx, bottom) {
    const p = this.sim.p, r = this.river;
    let prev = null;
    const zs = [];
    for (let d = FAR; d > 0.9; d *= 0.955) zs.push(p.z - BACK + d);
    for (const z of zs) {
      const h = halfAt(r, z), a = this.project(-h, 0, z), b = this.project(h, 0, z);
      if (!a || !b) continue;
      const cur = { y: a[1], l: a[0], r: b[0], z, sc: a[2] };
      if (prev) {
        const fog = clamp((cur.z - p.z) / FAR, 0, 1) * 0.8, band = Math.floor(z / 3.5) % 2;
        const water = band ? [38, 132, 140] : [44, 142, 150], ground = band ? [52, 110, 48] : [60, 122, 54], mist = [216, 236, 214];
        const y0 = prev.y, y1 = cur.y + 0.5;
        ctx.fillStyle = mix(ground, mist, fog); ctx.fillRect(0, y0, W, y1 - y0 + 1);
        ctx.fillStyle = mix(water, mist, fog);
        ctx.beginPath(); ctx.moveTo(prev.l, y0); ctx.lineTo(prev.r, y0); ctx.lineTo(cur.r, y1); ctx.lineTo(cur.l, y1); ctx.closePath(); ctx.fill();
        // foam where the water meets the banks, and the mud of the banks
        const fw = Math.max(1, 0.5 * cur.sc);
        ctx.fillStyle = `rgba(240,253,250,${0.8 - fog * 0.6})`;
        ctx.fillRect(cur.l, y1 - 1, fw, Math.max(1, y0 - y1 + 2)); ctx.fillRect(cur.r - fw, y1 - 1, fw, Math.max(1, y0 - y1 + 2));
        ctx.fillStyle = mix([110, 82, 50], mist, fog);
        ctx.fillRect(cur.l - 0.9 * cur.sc, y1, 0.9 * cur.sc, Math.max(1, y0 - y1 + 1)); ctx.fillRect(cur.r, y1, 0.9 * cur.sc, Math.max(1, y0 - y1 + 1));
        // a fork's island: mud and sand at its edge, jungle on top
        const w0 = this.islandAt(prev.z), w1 = this.islandAt(z);
        if (w0 > 0.02 || w1 > 0.02) {
          for (const [col, k] of [[[176, 146, 96], 1], [[72, 130, 58], 0.78]]) {
            const a0 = this.project(-w0 * k, 0, prev.z), b0 = this.project(w0 * k, 0, prev.z), a1 = this.project(-w1 * k, 0, z), b1 = this.project(w1 * k, 0, z);
            if (!a0 || !a1) continue;
            ctx.fillStyle = mix(col, mist, fog); ctx.beginPath(); ctx.moveTo(a0[0], y0); ctx.lineTo(b0[0], y0); ctx.lineTo(b1[0], y1); ctx.lineTo(a1[0], y1); ctx.closePath(); ctx.fill();
          }
          const a1 = this.project(-w1, 0, z), b1 = this.project(w1, 0, z);
          if (a1) { ctx.fillStyle = `rgba(240,253,250,${0.8 - fog * 0.6})`; ctx.fillRect(a1[0] - fw, y1 - 1, fw, Math.max(1, y0 - y1 + 2)); ctx.fillRect(b1[0], y1 - 1, fw, Math.max(1, y0 - y1 + 2)); }
        }
        // ripples running downstream
        if (band && cur.sc > 4) {
          ctx.strokeStyle = `rgba(220,250,250,${0.35 - fog * 0.3})`; ctx.lineWidth = 1;
          for (let k = 0; k < 3; k++) { const x = lerp(cur.l, cur.r, hash(Math.floor(z / 3.5) * 3 + k)); ctx.beginPath(); ctx.moveTo(x - cur.sc * 0.6, y1); ctx.lineTo(x + cur.sc * 0.6, y1); ctx.stroke(); }
        }
      }
      prev = cur;
    }
    // the water under the raft, to the bottom of the screen
    if (prev) {
      ctx.fillStyle = 'rgb(60,122,54)'; ctx.fillRect(0, prev.y, W, bottom - prev.y);
      ctx.fillStyle = 'rgb(44,142,150)'; ctx.beginPath(); ctx.moveTo(prev.l, prev.y); ctx.lineTo(prev.r, prev.y); ctx.lineTo(prev.r + (prev.r - W / 2) * 2, bottom); ctx.lineTo(prev.l - (W / 2 - prev.l) * 2, bottom); ctx.closePath(); ctx.fill();
    }
  }

  /** The island's half-width at z (0 where there is none). */
  islandAt(z) { let w = 0; for (const f of this.river.forks) w = Math.max(w, islandW(f, z)); return w; }

  /** Palms and bushes on a fork's island. */
  drawIslandTree(ctx, f, z) {
    const w = islandW(f, z); if (w < 1.1) return;
    const k = hash(Math.round(z) * 17 + 3), x = (k - 0.5) * (w - 0.9) * 1.2;
    const q = this.project(x, 0, z); if (!q) return;
    const [px, py, sc] = q, fog = clamp((z - this.sim.p.z) / FAR, 0, 1) * 0.75, mist = [216, 236, 214];
    if (k > 0.45) {                                   // a palm
      const tall = (3.5 + k * 3) * sc, lean = (k - 0.7) * tall * 0.5;
      ctx.strokeStyle = mix([110, 78, 46], mist, fog); ctx.lineWidth = Math.max(1, 0.28 * sc);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.quadraticCurveTo(px + lean * 0.3, py - tall * 0.6, px + lean, py - tall); ctx.stroke();
      ctx.strokeStyle = mix([34, 130, 52], mist, fog); ctx.lineWidth = Math.max(1, 0.35 * sc);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + k, l = 2 * sc; ctx.beginPath(); ctx.moveTo(px + lean, py - tall); ctx.quadraticCurveTo(px + lean + Math.cos(a) * l * 0.6, py - tall - l * 0.3, px + lean + Math.cos(a) * l, py - tall + Math.abs(Math.sin(a)) * l * 0.4 + l * 0.2); ctx.stroke(); }
    } else {                                          // a bush
      for (let i = 0; i < 3; i++) { ctx.fillStyle = mix(i % 2 ? [40, 104, 48] : [58, 132, 60], mist, fog); ctx.beginPath(); ctx.arc(px + (i - 1) * 0.6 * sc, py - (0.5 + (i % 2) * 0.3) * sc, (0.6 + k * 0.5) * sc, 0, TAU); ctx.fill(); }
    }
  }

  /** At the island's nose: a sign pointing the two ways (FAST with a golden mango, and SAFE). */
  drawForkSign(ctx, f) {
    const z = f.z0 + 3, a = this.project(0, 0, z), b = this.project(0, 3.2, z);
    if (!a || !b) return;
    const sc = a[2];
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = Math.max(1, 0.2 * sc); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    for (const [side, y, label, col] of [[-f.side, 0, 'FAST', '#f59e0b'], [f.side, 1.1, 'SAFE', '#86efac']]) {
      const x0 = b[0], y0 = b[1] + y * sc, l = 3 * sc * side, hgt = 0.9 * sc;
      ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + l * 0.8, y0); ctx.lineTo(x0 + l, y0 + hgt / 2); ctx.lineTo(x0 + l * 0.8, y0 + hgt); ctx.lineTo(x0, y0 + hgt); ctx.closePath(); ctx.fill();
      if (sc > 3) { ctx.fillStyle = col; ctx.font = `800 ${Math.max(6, 0.62 * sc)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x0 + l * 0.42, y0 + hgt / 2 + 0.03 * sc); }
    }
  }

  drawRock(ctx, o) {
    const q = this.project(o.x, 0, o.z);
    if (!q || q[0] < -100 || q[0] > W + 100) return;
    const [x, y, sc] = q, w = o.r * sc, h = o.r * sc * 0.85;
    ctx.fillStyle = 'rgba(240,253,250,.8)'; ctx.beginPath(); ctx.ellipse(x, y, w * 1.3, Math.max(1.5, w * 0.22), 0, 0, TAU); ctx.fill();   // foam round it
    const pl = this.project(o.x, 0.12, o.z - o.r * 1.1);                // its pillow: water heaped up on the upstream face
    if (pl) { const pw = w * (1.05 + 0.06 * Math.sin(this.t * 8 + o.z)); ctx.fillStyle = 'rgba(248,255,255,.75)'; ctx.beginPath(); ctx.ellipse(pl[0], pl[1], pw, Math.max(1.5, w * 0.18), 0, Math.PI, TAU); ctx.fill(); }
    const g = ctx.createLinearGradient(x - w, y - h, x + w, y);
    g.addColorStop(0, '#9ca3af'); g.addColorStop(0.5, '#6b7280'); g.addColorStop(1, '#374151');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(x - w, y); ctx.quadraticCurveTo(x - w * 1.05, y - h * 0.9, x - w * 0.2, y - h); ctx.quadraticCurveTo(x + w * 0.7, y - h * 1.05, x + w, y - h * 0.2); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(132,204,22,.5)'; ctx.beginPath(); ctx.ellipse(x - w * 0.3, y - h * 0.85, w * 0.35, h * 0.12, -0.2, 0, TAU); ctx.fill();   // moss
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(x - w * 0.35, y - h * 0.6, w * 0.2, h * 0.25, -0.5, 0, TAU); ctx.fill();
  }

  drawMango(ctx, q) {
    const pr = this.project(q.x, 0.25 + Math.sin(this.t * 3 + q.z) * 0.08, q.z);
    if (!pr) return;
    const [x, y, sc] = pr, r = 0.32 * sc;
    if (r < 0.8) return;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
    if (q.gold) {                                    // a golden mango: gold, glowing, sparkling
      ctx.fillStyle = 'rgba(253,224,71,.28)'; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, TAU); ctx.fill();
      g.addColorStop(0, '#fffbeb'); g.addColorStop(0.5, '#facc15'); g.addColorStop(1, '#a16207');
      const tw = (Math.sin(this.t * 7 + q.z) + 1) / 2;
      ctx.strokeStyle = `rgba(255,255,255,${0.4 + tw * 0.6})`; ctx.lineWidth = Math.max(1, r * 0.12);
      ctx.beginPath(); ctx.moveTo(x - r * 1.6, y - r * 1.2); ctx.lineTo(x - r * 0.9, y - r * 1.2); ctx.moveTo(x - r * 1.25, y - r * 1.55); ctx.lineTo(x - r * 1.25, y - r * 0.85); ctx.stroke();
    } else { g.addColorStop(0, '#fde047'); g.addColorStop(0.6, '#f97316'); g.addColorStop(1, '#c2410c'); }
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, r * 1.15, r, 0.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.ellipse(x + r * 0.6, y - r * 0.9, r * 0.5, r * 0.22, -0.6, 0, TAU); ctx.fill();
  }

  drawFlag(ctx, f) {
    const h = halfAt(this.river, f.z);
    for (const side of [-1, 1]) {
      const a = this.project(side * (h + 0.6), 0, f.z), b = this.project(side * (h + 0.6), 4.2, f.z);
      if (!a || !b) continue;
      ctx.strokeStyle = '#a16207'; ctx.lineWidth = Math.max(1, 0.18 * a[2]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      const fw = 1.4 * a[2], wave = Math.sin(this.t * 6 + side) * 0.15 * a[2];
      ctx.fillStyle = f.passed ? '#86efac' : '#ef4444';
      ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.quadraticCurveTo(b[0] - side * fw * 0.5, b[1] + wave, b[0] - side * fw, b[1] + 0.4 * a[2]); ctx.lineTo(b[0], b[1] + 0.8 * a[2]); ctx.closePath(); ctx.fill();
    }
  }

  drawLanding(ctx) {
    const r = this.river, z = r.len + 6, h = halfAt(r, z);
    const a = this.project(-h - 1, 0.4, z), b = this.project(h + 1, 0.4, z), c = this.project(-h - 1, 0.4, z + 6), d = this.project(h + 1, 0.4, z + 6);
    if (!a || !b || !c || !d) return;
    ctx.fillStyle = '#a16207'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(d[0], d[1]); ctx.lineTo(c[0], c[1]); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#713f12'; ctx.lineWidth = Math.max(1, a[2] * 0.08);
    for (let k = 1; k < 10; k++) { const x = lerp(a[0], b[0], k / 10); ctx.beginPath(); ctx.moveTo(x, a[1]); ctx.lineTo(lerp(c[0], d[0], k / 10), c[1]); ctx.stroke(); }
    // a sign: LANDING
    const s = this.project(0, 3.6, z + 6);
    if (s) {
      ctx.fillStyle = '#78350f'; roundRect(ctx, s[0] - 2.6 * s[2], s[1] - 0.6 * s[2], 5.2 * s[2], 1.3 * s[2], 0.2 * s[2]); ctx.fill();
      ctx.fillStyle = '#fef3c7'; ctx.font = `800 ${Math.max(6, 0.8 * s[2])}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('LANDING', s[0], s[1] + 0.05 * s[2]);
    }
    // the Iceman, waiting on the landing (he is following the emerald through the jungle): he waves you in
    const ice = this.project(h * 0.45, 0.4, z + 2.5);
    if (ice && ice[2] > 4) drawIcemanCameo(ctx, ice[0], ice[1], { h: 1.7 * ice[2], t: this.t, face: -1, cheer: this.arrive > 0 ? 1 : 0, say: this.arrive > 0 ? 'NICE!' : ice[2] > 14 ? 'THIS WAY!' : '', heat: 0.4 });
  }

  /** A jungle tree on the bank: a leaning trunk and a crown of leaves (a palm now and then). */
  drawTree(ctx, z, side) {
    const k = hash(Math.round(z) * 13 + side * 7), h = halfAt(this.river, z);
    const q = this.project(side * (h + 2.5 + k * 9), 0, z);
    if (!q || q[0] < -200 || q[0] > W + 200) return;
    const [x, y, sc] = q, tall = (6 + k * 7) * sc, lean = side * (0.15 + k * 0.2) * tall * 0.3;
    const fog = clamp((z - this.sim.p.z) / FAR, 0, 1) * 0.75, mist = [216, 236, 214];
    ctx.strokeStyle = mix([92, 64, 40], mist, fog); ctx.lineWidth = Math.max(1, 0.35 * sc);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * 0.2, y - tall * 0.5, x - lean, y - tall); ctx.stroke();
    if (k > 0.6) {                                   // a palm
      ctx.strokeStyle = mix([34, 120, 50], mist, fog); ctx.lineWidth = Math.max(1, 0.45 * sc);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, l = 2.6 * sc; ctx.beginPath(); ctx.moveTo(x - lean, y - tall); ctx.quadraticCurveTo(x - lean + Math.cos(a) * l * 0.6, y - tall - l * 0.3, x - lean + Math.cos(a) * l, y - tall + Math.abs(Math.sin(a)) * l * 0.4 + l * 0.2); ctx.stroke(); }
    } else {
      for (let i = 0; i < 5; i++) {
        const bx = x - lean + (hash(i + z) - 0.5) * 3.2 * sc, by = y - tall - (hash(i * 3 + z) - 0.3) * 2 * sc, br = (1.4 + hash(i * 5 + z)) * sc;
        ctx.fillStyle = mix(i % 2 ? [36, 98, 46] : [48, 120, 56], mist, fog); ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill();
      }
    }
    // ferns at its foot
    ctx.fillStyle = mix([70, 140, 60], mist, fog);
    ctx.beginPath(); ctx.ellipse(x, y, 1.6 * sc, 0.5 * sc, 0, Math.PI, TAU); ctx.fill();
  }

  // ── Hazards ──────────────────────────────────────────────────
  /** A log drifting across the river, rolling as it goes. */
  draw_log(ctx, h) {
    const p = this.sim.p, x = logAt(h, p.z, this.river);
    const a = this.project(x - h.half, 0.25, h.z), b = this.project(x + h.half, 0.25, h.z);
    if (!a || !b || b[0] < -60 || a[0] > W + 60) return;
    const th = 0.5 * a[2], roll = (p.z - h.z) * h.s * h.dir * 2.2;
    ctx.fillStyle = 'rgba(240,253,250,.7)'; ctx.beginPath(); ctx.ellipse((a[0] + b[0]) / 2, a[1] + th * 0.45, (b[0] - a[0]) * 0.56, th * 0.35, 0, 0, TAU); ctx.fill();
    const g = ctx.createLinearGradient(0, a[1] - th / 2, 0, a[1] + th / 2);
    g.addColorStop(0, '#a47148'); g.addColorStop(0.5, '#7c4a26'); g.addColorStop(1, '#4a2b14');
    ctx.fillStyle = g; roundRect(ctx, a[0], a[1] - th / 2, b[0] - a[0], th, th / 2); ctx.fill();
    ctx.strokeStyle = 'rgba(40,20,8,.45)'; ctx.lineWidth = Math.max(1, th * 0.08);
    for (let k = 0; k < 6; k++) { const u = ((k / 6 + roll) % 1 + 1) % 1, yy = a[1] - th / 2 + th * (0.5 - 0.5 * Math.cos(u * Math.PI)); ctx.beginPath(); ctx.moveTo(a[0] + th * 0.3, yy); ctx.lineTo(b[0] - th * 0.3, yy); ctx.stroke(); }   // bark, rolling
    ctx.fillStyle = '#d4a373'; ctx.beginPath(); ctx.ellipse(b[0] - th * 0.25, a[1], th * 0.25, th * 0.48, 0, 0, TAU); ctx.fill();   // the cut end
    ctx.strokeStyle = '#8b5a2b'; ctx.beginPath(); ctx.ellipse(b[0] - th * 0.25, a[1], th * 0.12, th * 0.25, 0, 0, TAU); ctx.stroke();
  }

  /** A crocodile: eyes and snout by the bank, then out across the water in a lunge, jaws open. */
  draw_croc(ctx, h) {
    const p = this.sim.p, { k, nose } = crocAt(h, p.z), tail = nose + h.side * CROC_LEN;
    const n = this.project(nose, 0.15, h.z), t = this.project(tail, 0.15, h.z);
    if (!n || !t) return;
    const sc = n[2], up = k * 0.35 * sc, nx = n[0], ny = n[1] - up, tx = t[0], ty = t[1];
    if (k <= 0) {                                    // lurking: two eyes and a snout tip, bubbles
      const ex = lerp(nx, tx, 0.22);
      ctx.fillStyle = '#365314'; ctx.beginPath(); ctx.ellipse(ex, ny, 0.35 * sc, 0.12 * sc, 0, Math.PI, TAU); ctx.fill();
      ctx.fillStyle = '#facc15'; for (const d of [-0.12, 0.12]) { ctx.beginPath(); ctx.arc(ex + d * sc, ny - 0.07 * sc, Math.max(1, 0.06 * sc), 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#3f6212'; ctx.beginPath(); ctx.ellipse(nx, ny, 0.2 * sc, 0.06 * sc, 0, Math.PI, TAU); ctx.fill();
      if (sc > 3) { ctx.fillStyle = 'rgba(240,253,250,.7)'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(ex + Math.sin(this.t * 3 + i * 2) * 0.4 * sc, ny + 0.1 * sc, Math.max(0.8, 0.04 * sc), 0, TAU); ctx.fill(); } }
      return;
    }
    // the splash it makes, the body, the jaws
    ctx.fillStyle = 'rgba(240,253,250,.75)'; ctx.beginPath(); ctx.ellipse((nx + tx) / 2, n[1], Math.abs(tx - nx) * 0.6, 0.18 * sc, 0, 0, TAU); ctx.fill();
    const bw = 0.32 * sc;
    const g = ctx.createLinearGradient(0, ny - bw, 0, ny + bw);
    g.addColorStop(0, '#65a30d'); g.addColorStop(0.6, '#3f6212'); g.addColorStop(1, '#1a2e05');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(nx, ny); ctx.quadraticCurveTo(lerp(nx, tx, 0.4), ny - bw * 1.3, tx, ty - bw * 0.2); ctx.quadraticCurveTo(lerp(nx, tx, 0.5), ny + bw * 0.6, nx, ny + bw * 0.2); ctx.fill();
    ctx.fillStyle = '#4d7c0f'; for (let i = 1; i < 6; i++) { const u = i / 7, sx = lerp(nx, tx, u); ctx.beginPath(); ctx.moveTo(sx - bw * 0.15, ny - bw * (1.1 - u * 0.6)); ctx.lineTo(sx, ny - bw * (1.5 - u * 0.7)); ctx.lineTo(sx + bw * 0.15, ny - bw * (1.1 - u * 0.6)); ctx.fill(); }   // ridges
    const jaw = 0.25 + 0.3 * Math.abs(Math.sin(this.t * 10)) * k, dir = -h.side;
    ctx.fillStyle = '#4d7c0f'; ctx.beginPath(); ctx.moveTo(nx - dir * bw * 0.2, ny - bw * 0.3); ctx.lineTo(nx + dir * bw * 1.6, ny - bw * (0.3 + jaw)); ctx.lineTo(nx + dir * bw * 1.5, ny - bw * 0.1); ctx.fill();   // upper jaw
    ctx.beginPath(); ctx.moveTo(nx - dir * bw * 0.2, ny + bw * 0.1); ctx.lineTo(nx + dir * bw * 1.5, ny + bw * (0.1 + jaw * 0.6)); ctx.lineTo(nx + dir * bw * 1.4, ny - bw * 0.05); ctx.fill();   // lower jaw
    ctx.fillStyle = '#f8fafc'; for (let i = 0; i < 4; i++) { const u = 0.3 + i * 0.3; ctx.beginPath(); ctx.moveTo(nx + dir * bw * u, ny - bw * 0.15); ctx.lineTo(nx + dir * bw * (u + 0.08), ny - bw * 0.02); ctx.lineTo(nx + dir * bw * (u + 0.16), ny - bw * 0.15); ctx.fill(); }   // teeth
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(nx - dir * bw * 0.4, ny - bw * 0.75, Math.max(1, bw * 0.16), 0, TAU); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(nx - dir * bw * 0.4, ny - bw * 0.75, Math.max(0.6, bw * 0.06), 0, TAU); ctx.fill();
  }

  /** A whirlpool: dark swirling rings drawn flat on the water, turning. */
  draw_pool(ctx, h) {
    const c = this.project(h.x, 0, h.z);
    if (!c || c[0] < -200 || c[0] > W + 200) return;
    const R = h.R * 1.3, sc = c[2], rx = R * sc, ry = R * sc * clamp((c[1] - HORIZON) / 260, 0.12, 0.5);
    const g = ctx.createRadialGradient(c[0], c[1], 1, c[0], c[1], rx);
    g.addColorStop(0, 'rgba(6,40,48,.9)'); g.addColorStop(0.5, 'rgba(16,80,90,.55)'); g.addColorStop(1, 'rgba(30,120,130,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(c[0], c[1], rx, ry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(220,250,250,.6)'; ctx.lineWidth = Math.max(1, sc * 0.08);
    for (let i = 0; i < 4; i++) {                     // spiral arms, turning
      ctx.beginPath();
      for (let u = 0; u <= 1; u += 0.05) { const a = this.t * 4 + i * TAU / 4 + u * 5, rr = (1 - u) * 0.95 + 0.05; const x = c[0] + Math.cos(a) * rx * rr, y = c[1] + Math.sin(a) * ry * rr; u ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
  }

  /** A waterfall: a rock ledge across the river with one smooth chute; past it the water drops away in spray. */
  draw_fall(ctx, h) {
    const r = this.river, hw = halfAt(r, h.z) + 1;
    const L = this.project(-hw, 0, h.z), A = this.project(h.a, 0, h.z), B = this.project(h.b, 0, h.z), R = this.project(hw, 0, h.z);
    if (!L || !A || !B || !R) return;
    const sc = A[2], y = A[1];
    // the drop: white water and mist rising beyond the lip
    ctx.fillStyle = 'rgba(236,254,255,.85)'; ctx.fillRect(L[0], y - 0.15 * sc, R[0] - L[0], 0.3 * sc);
    for (let i = 0; i < 10; i++) { const u = (i + 0.5) / 10, mx = lerp(L[0], R[0], u), my = y - (0.6 + 0.4 * Math.sin(this.t * 3 + i)) * sc; ctx.fillStyle = 'rgba(240,253,255,.16)'; ctx.beginPath(); ctx.ellipse(mx, my, 0.9 * sc, 0.45 * sc, 0, 0, TAU); ctx.fill(); }
    // the ledge: boulders either side of the chute
    for (const [x0, x1] of [[L[0], A[0]], [B[0], R[0]]]) {
      const n = Math.max(1, Math.round((x1 - x0) / (1.2 * sc)));
      for (let i = 0; i < n; i++) {
        const cx = lerp(x0, x1, (i + 0.5) / n), w = (x1 - x0) / n * 0.62, hh = w * (0.7 + 0.3 * hash(i * 7 + Math.round(h.z)));
        const g = ctx.createLinearGradient(cx - w, y - hh, cx + w, y);
        g.addColorStop(0, '#a8a29e'); g.addColorStop(1, '#44403c');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, y, w, hh, 0, Math.PI, TAU); ctx.fill();
      }
    }
    // the chute: smooth green water with arrows
    ctx.fillStyle = 'rgba(52,211,153,.35)'; ctx.fillRect(A[0], y - 0.12 * sc, B[0] - A[0], 0.24 * sc);
    ctx.strokeStyle = 'rgba(236,254,255,.9)'; ctx.lineWidth = Math.max(1, 0.1 * sc);
    const mx = (A[0] + B[0]) / 2, aw = 0.35 * sc;
    ctx.beginPath(); ctx.moveTo(mx - aw, y - aw * 1.4); ctx.lineTo(mx, y - aw * 0.6); ctx.lineTo(mx + aw, y - aw * 1.4); ctx.stroke();
  }

  /** The bamboo raft and its capybara, in 3D: it turns with its heading, and the capybara paddles on
   *  the side that swings the nose the way you steer (paddle on the right to turn left). */
  drawRaft(ctx) {
    const s = this.s, p = this.sim.p, gold = s.gold, bob = Math.sin(this.t * 7) * 2 + Math.sin(this.t * 3.1) * 1.5;
    const dr = this.drop > 0 ? Math.sin((1 - this.drop / 0.7) * Math.PI) : 0;          // shooting a waterfall: up, over and down
    const th = p.th + (this.drop > 0 ? 0.12 * Math.sin(this.drop * 9) : 0), ns = Math.sin(th), nc = Math.cos(th);
    const F0 = this.flip, fk = F0 ? clamp(F0.t / 0.7, 0, 1) : 0, ease = fk * fk * (3 - 2 * fk);
    // a crash: the raft is thrown up and rolls right over (seen from behind, a roll is a turn of the picture)
    const lift = -dr * 46 + bob - (F0 ? Math.sin(Math.PI * Math.min(1, fk * 1.15)) * 44 - fk * 10 : 0);
    const roll = clamp(p.om / 1.6, -1, 1) * 0.06 + (F0 ? F0.dir * Math.PI * ease : 0);
    // a point on the raft: u across it, w along it (to the nose), y up
    const at = (u, w, y = 0.18) => { const q = this.project(p.x + u * nc + w * ns, y, p.z + w * nc - u * ns); return q ? [q[0], q[1] + lift, q[2]] : null; };
    const c = at(0, 0);
    if (!c) return;
    ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(roll); ctx.translate(-c[0], -c[1]);
    // its shadow and the wake behind it
    const s0 = at(-PR - 0.2, -PL - 0.2, 0), s1 = at(PR + 0.2, -PL - 0.2, 0), s2 = at(PR + 0.2, PL + 0.2, 0), s3 = at(-PR - 0.2, PL + 0.2, 0);
    if (s0 && s1 && s2 && s3) { ctx.fillStyle = 'rgba(10,40,40,.16)'; ctx.beginPath(); ctx.moveTo(s0[0], s0[1] - lift); ctx.lineTo(s1[0], s1[1] - lift); ctx.lineTo(s2[0], s2[1] - lift); ctx.lineTo(s3[0], s3[1] - lift); ctx.fill(); }
    // six bamboo poles, far ones first
    const poles = [0, 1, 2, 3, 4, 5].map((i) => -PR + 0.14 + i * (2 * PR - 0.28) / 5);
    const order = poles.slice().sort((u1, u2) => (ns > 0 ? u1 - u2 : u2 - u1));
    for (const u of order) {
      const back = at(u, -PL), front = at(u, PL);
      if (!back || !front) continue;
      const wdt = 0.26 * back[2];
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#6b6b28'; ctx.lineWidth = wdt + 2; ctx.beginPath(); ctx.moveTo(back[0], back[1]); ctx.lineTo(front[0], front[1]); ctx.stroke();
      ctx.strokeStyle = '#cfc870'; ctx.lineWidth = wdt; ctx.beginPath(); ctx.moveTo(back[0], back[1]); ctx.lineTo(front[0], front[1]); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,220,.45)'; ctx.lineWidth = wdt * 0.25; ctx.beginPath(); ctx.moveTo(back[0] - wdt * 0.2, back[1] - wdt * 0.2); ctx.lineTo(front[0] - wdt * 0.1, front[1] - wdt * 0.1); ctx.stroke();
    }
    ctx.lineCap = 'butt';
    for (const w of [-PL * 0.6, PL * 0.55]) { const l = at(-PR, w, 0.3), r = at(PR, w, 0.3); if (l && r) { ctx.strokeStyle = '#7c5a2e'; ctx.lineWidth = Math.max(2, 0.08 * l[2]); ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(r[0], r[1]); ctx.stroke(); } }   // lashings
    // the capybara, sitting in the middle facing back at us (as a rower does), her mood on her face
    const body = at(0, -0.1, 0.2 + 0.3 * CAPY);
    if (F0) {                                                          // upside down: the raft's underside, dripping
      if (fk > 0.5) { ctx.fillStyle = 'rgba(30,60,40,.35)'; const a0 = at(-PR, -PL, 0.25), a1 = at(PR, PL, 0.25); if (a0 && a1) { ctx.fillRect(Math.min(a0[0], a1[0]), Math.min(a0[1], a1[1]), Math.abs(a1[0] - a0[0]), Math.abs(a1[1] - a0[1])); } }
    } else if (body) {
      const side = p.steer ? -p.steer : 0;
      drawCapy(ctx, {
        x: body[0], y: body[1], sc: body[2] * CAPY, t: this.t, face: this.face, faceT: this.faceT, gold,
        lean: clamp(-p.om / 2, -1, 1), look: clamp(p.vx / 4, -1, 1),
        stroke: { side: p.boostT > 0 ? 0 : side, k: this.strokeK, boost: p.boostT > 0 }, blink: this.blinkT < 0 ? 1 : 0,
      });
      if (side && this.strokeK < 0.72 && Math.random() < 0.5) { const bl = at(side * (PR + 0.2), -0.2, 0); if (bl) this.splash(bl[0], bl[1], 1, '#e0fbff'); }
    }
    ctx.restore();
    if (F0 && body) {                                                  // the capybara, tumbling off into the river
      const k = clamp(F0.t / 0.6, 0, 1), x = body[0] + F0.dir * 120 * k, y = body[1] - Math.sin(Math.PI * k) * 80 + k * k * 40;
      if (k < 1) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(F0.dir * k * 5); ctx.translate(-x, -y);
        drawCapy(ctx, { x, y, sc: body[2] * CAPY * (1 - 0.15 * k), t: this.t, face: 'scared', faceT: 0, gold: s.gold, lean: 0, look: 0, stroke: { side: 0, k: 0 }, blink: 0 });
        ctx.restore();
      } else {                                                         // her head bobbing up in the water
        const hy = RAFT_Y - 20 + Math.sin(this.t * 6) * 3, hx = W / 2 + F0.dir * 115, sc = body[2] * CAPY;
        ctx.fillStyle = s.gold ? '#f59e0b' : '#8a5a3b'; ctx.beginPath(); ctx.ellipse(hx, hy, 0.42 * sc, 0.3 * sc, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(hx - 0.14 * sc, hy - 0.08 * sc, 0.05 * sc, 0, TAU); ctx.arc(hx + 0.14 * sc, hy - 0.08 * sc, 0.05 * sc, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(236,254,255,.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(hx, hy + 0.2 * sc, 0.6 * sc + Math.sin(this.t * 8) * 3, 0.12 * sc, 0, 0, TAU); ctx.stroke();
      }
    }
  }

  /** A fish leaping across the river in a silver arc. */
  drawFish(ctx, q) {
    const pr = this.project(q.x, q.h, q.z);
    if (!pr) return;
    const [x, y, sc] = pr, k = q.t / 1.1, ang = (1 - 2 * k) * -0.9 * Math.sign(q.x1 - q.x0);
    if (sc < 3) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(Math.sign(q.x1 - q.x0) || 1, 1);
    const L = 0.55 * sc * q.k, Hh = 0.2 * sc * q.k;
    const g = ctx.createLinearGradient(0, -Hh, 0, Hh); g.addColorStop(0, '#94a3b8'); g.addColorStop(0.5, '#e2e8f0'); g.addColorStop(1, '#f8fafc');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, L / 2, Hh, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#64748b'; ctx.beginPath(); ctx.moveTo(-L * 0.45, 0); ctx.lineTo(-L * 0.75, -Hh * 0.9 + Math.sin(this.t * 30) * Hh * 0.3); ctx.lineTo(-L * 0.75, Hh * 0.9); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(L * 0.3, -Hh * 0.2, Math.max(1, Hh * 0.18), 0, TAU); ctx.fill();
    ctx.restore();
    if (Math.random() < 0.3) this.splash(x, y + 4, 1, '#e0fbff');
  }

  /** A monkey in a bank tree: it hoots and bounces as the raft comes, waves, and sometimes throws a banana in. */
  drawMonkey(ctx, m) {
    const h = halfAt(this.river, m.z), pr = this.project(m.side * (h + 1.6), 3.2, m.z);
    if (!pr) return;
    const [x, y, sc] = pr, r = 0.3 * sc;
    if (r < 1.5) return;
    const t = this.t + m.ph, excited = m.seen && m.t < 4, bounce = excited ? Math.abs(Math.sin(t * 10)) * r * 0.8 : Math.sin(t * 2) * r * 0.1;
    // the branch it sits on
    ctx.strokeStyle = '#5b3b1f'; ctx.lineWidth = Math.max(2, r * 0.5); ctx.beginPath(); ctx.moveTo(x + m.side * r * 3, y + r * 1.6); ctx.lineTo(x - m.side * r * 2.5, y + r * 1.3); ctx.stroke();
    const by = y - bounce;
    ctx.fillStyle = '#7c4a24';
    ctx.beginPath(); ctx.ellipse(x, by + r * 0.5, r * 0.8, r, 0, 0, TAU); ctx.fill();               // body
    ctx.strokeStyle = '#7c4a24'; ctx.lineWidth = Math.max(1.5, r * 0.25);
    ctx.beginPath(); ctx.moveTo(x + m.side * r * 0.6, by + r); ctx.quadraticCurveTo(x + m.side * r * 2, by + r * 2.6, x + m.side * r * 1.4, by + r * 3.2); ctx.stroke();   // tail
    const wave = excited ? Math.sin(t * 14) * 0.6 : 0;                                                // an arm up, waving
    ctx.beginPath(); ctx.moveTo(x - m.side * r * 0.5, by); ctx.lineTo(x - m.side * r * (1.1 + wave * 0.3), by - r * (excited ? 1.3 : 0.2)); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, by - r * 0.7, r * 0.62, 0, TAU); ctx.fill();                          // head
    ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.ellipse(x, by - r * 0.6, r * 0.42, r * 0.36, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(x - r * 0.16, by - r * 0.72, Math.max(0.8, r * 0.07), 0, TAU); ctx.arc(x + r * 0.16, by - r * 0.72, Math.max(0.8, r * 0.07), 0, TAU); ctx.fill();
    if (excited) { ctx.fillStyle = '#3b0d0d'; ctx.beginPath(); ctx.ellipse(x, by - r * 0.45, r * 0.12, r * 0.14, 0, 0, TAU); ctx.fill(); }
    // a thrown banana, arcing into the river
    if (m.seen && m.t > 0.6 && m.t < 1.6 && hash(m.z * 13) < 0.5) {
      const k = (m.t - 0.6), bx = x - m.side * k * r * 9, byy = by - r + (-3 + 9 * k) * k * r * 3;
      ctx.save(); ctx.translate(bx, byy); ctx.rotate(this.t * 10); ctx.strokeStyle = '#facc15'; ctx.lineWidth = Math.max(2, r * 0.3); ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0.2, 2.6); ctx.stroke(); ctx.restore();
    }
  }

  /** A bird crossing the sky: a toucan (black, a big orange bill) or a white egret. */
  drawBird(ctx, b) {
    const flap = Math.sin(b.ph), x = b.x, y = b.y + Math.sin(b.ph * 0.3) * 4;
    ctx.save(); ctx.translate(x, y); ctx.scale(b.dir, 1);
    const body = b.kind === 'toucan' ? '#111827' : '#f8fafc';
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, 0, 9, 4.5, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = body; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-2, -1); ctx.quadraticCurveTo(-6, -10 * flap, -14, -4 - 12 * flap); ctx.stroke();
    if (b.kind === 'toucan') { ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(7, -3); ctx.quadraticCurveTo(17, -3, 18, 1); ctx.lineTo(7, 1); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fde047'; ctx.fillRect(4, -2, 3, 3); }
    else { ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(7, -1); ctx.lineTo(10, -6); ctx.stroke(); ctx.strokeStyle = '#facc15'; ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(16, -5); ctx.stroke(); }
    ctx.restore();
  }

  /** Speed lines streaking past the edges of the picture, more of them the faster the water. */
  drawSpeed(ctx, bottom) {
    const p = this.sim.p, k = clamp((p.v - 9) / 9, 0, 1);
    if (!this.streaks) this.streaks = Array.from({ length: 26 }, (_, i) => ({ a: (i / 26) * TAU + Math.random(), d: Math.random() }));
    ctx.strokeStyle = `rgba(236,254,255,${0.12 + 0.25 * k})`; ctx.lineWidth = 2;
    const cx = W / 2, cy = HORIZON + 40;
    for (const q of this.streaks) {
      q.d += (0.9 + 1.6 * k) * p.v / 600 * (0.6 + q.d);
      if (q.d > 1.4) { q.d = 0.25 + Math.random() * 0.2; q.a = Math.random() * TAU; }
      const ca = Math.cos(q.a), sa = Math.sin(q.a) * 0.75, r0 = 220 * q.d, r1 = r0 + 30 + 90 * k * q.d;
      if (sa < 0.15 || (Math.abs(ca * r0) < W * 0.34 && sa * r0 < 300)) continue;   // only on the water, round the edges
      ctx.beginPath(); ctx.moveTo(cx + ca * r0, cy + sa * r0); ctx.lineTo(cx + ca * r1, Math.min(bottom, cy + sa * r1)); ctx.stroke();
    }
  }

  drawHud(ctx) {
    const r = this.river, p = this.sim.p, x = 16, y = 14, w = W - 32, frac = clamp(p.z / r.len, 0, 1);
    ctx.fillStyle = 'rgba(6,30,30,.55)'; roundRect(ctx, x, y, w, 16, 8); ctx.fill();
    ctx.fillStyle = '#34d399'; roundRect(ctx, x, y, Math.max(16, w * frac), 16, 8); ctx.fill();
    for (const f of r.flags) { const fx = x + w * f.z / r.len; ctx.fillStyle = f.passed ? '#bbf7d0' : '#ef4444'; ctx.beginPath(); ctx.moveTo(fx, y - 3); ctx.lineTo(fx + 8, y + 1); ctx.lineTo(fx, y + 5); ctx.closePath(); ctx.fill(); ctx.fillRect(fx - 1, y - 3, 2, 19); }
    ctx.fillStyle = '#fff'; ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(Math.max(0, r.len - p.z))} m to the landing`, W / 2, y + 8.5);
    // the boost: a gauge that fills while the oars get ready, glowing when they are
    const by = y + 24, bw = 96, bx = W / 2 - bw / 2, ready = p.boostT <= 0 && p.boostCD <= 0;
    const fill = p.boostT > 0 ? p.boostT / BOOST_T : 1 - p.boostCD / BOOST_WAIT;
    ctx.fillStyle = 'rgba(6,30,30,.55)'; roundRect(ctx, bx, by, bw, 12, 6); ctx.fill();
    ctx.fillStyle = p.boostT > 0 ? '#fde047' : ready ? `rgba(253,224,71,${0.75 + 0.25 * Math.sin(this.t * 6)})` : '#a3a3a3';
    roundRect(ctx, bx, by, Math.max(12, bw * fill), 12, 6); ctx.fill();
    ctx.fillStyle = ready || p.boostT > 0 ? '#422006' : '#f5f5f4'; ctx.font = '800 9px system-ui, sans-serif';
    ctx.fillText(ready ? (this.touchUI() ? 'BOOST: HOLD ◀ + ▶' : 'BOOST: ← + →') : 'BOOST', W / 2, by + 6.5);
  }

  drawButtons(ctx) {
    const C = this.ctl, on = this.btnOn || {};
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [k, label] of [['left', '◀'], ['right', '▶']]) {
      const b = C[k];
      ctx.fillStyle = on[k] ? 'rgba(13,148,136,0.85)' : 'rgba(6,50,50,0.55)'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = '800 32px system-ui, sans-serif'; ctx.fillText(label, b.x, b.y + 1);
    }
  }
}
