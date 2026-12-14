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
//  The river's bends are only drawn (bendAt): the raft is carried round them by the current. Gameplay
//  randomness comes only from s.rng (Daily Challenge); Math.random is for spray and leaves only.
// ─────────────────────────────────────────────────────────────
import { runGame, roundRect, clamp } from '../../assets/js/engine.js';
import { RiverSim, makeRiver, halfAt, roomTo, FINAL_LEVEL, PR, PL } from './world.js';

const W = 480, H = 720;
const HORIZON = 250;                 // screen y of the far water
const RAFT_Y = 610;                  // screen y of the water under the raft
const CAM_H = 3.4;                   // the camera's height above the water (m) …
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
const bendAt = (seed, z) => 7 * Math.sin(z / 75 + seed) + 3 * Math.sin(z / 31 + seed * 2.3) + 1.2 * Math.sin(z / 13 + seed * 5.1);

// Original music: racing down a jungle river (assets/js/audio.js 'jungle' kit, 'rapids' chords).
const _ = null;
const TUNE = [
  64, _, 67, _, 71, _, 69, 67,   64, _, 67, _, 72, _, 71, 69,
  67, _, 71, _, 74, _, 72, 71,   69, _, 66, _, 62, _, _, _,
  64, _, 67, _, 71, _, 74, _,    72, _, 71, _, 67, _, 64, _,
  62, _, 66, _, 69, _, 67, 66,   63, _, 66, _, 71, _, _, _,
];
const MUSIC = { bpm: 164, style: 'rapids', kit: 'jungle', melody: TUNE };   // fast: it is the rapids

const LEVEL_INFO = {
  1: 'Steer with ← → (or ◀ ▶). Miss the rocks, pass the flags, reach the landing.',
  2: 'Close shaves score! Slip past a rock with only a hand\'s width to spare.',
  4: 'The banks pinch in at the narrows. A bank only bumps you; a rock flips you.',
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
  fruit: (S, k = 0) => { S.noise({ dur: 0.05, vol: 0.08, freq: 2000, type: 'bandpass' }); S.tone({ freq: S.note(79 + Math.min(k, 8)), dur: 0.2, type: 'sine', vol: 0.12, delay: 0.02 }); },
  shave: (S, pan) => { S.noise({ dur: 0.3, vol: 0.1, freq: 3000, to: 900, type: 'bandpass', pan }); S.tone({ freq: S.note(84), to: S.note(91), dur: 0.15, type: 'sine', vol: 0.06, delay: 0.05 }); },
  win: (S) => [0, 4, 7, 12, 16, 19, 24].forEach((d, i) => S.tone({ freq: S.note(67 + d), dur: 0.3, type: 'triangle', vol: 0.1, delay: i * 0.07 })),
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
    this.seed = (this.river.rocks[0]?.x || 1) * 3.7 + level;
    this.arrive = 0; this.flawless = true; this.shaved = new Set(); this.nuts = 0;
    this.camX = this.sim.p.x; this.lastDir = 0; this.lean = 0;
  }
  onLifeLost() { this.sim.reset(); this.camX = this.sim.p.x; this.flawless = false; this.spray = []; }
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
    return (right ? 1 : 0) - (left ? 1 : 0);
  }

  // ── Play ─────────────────────────────────────────────────────
  update(dt) {
    const s = this.s, sim = this.sim, p = sim.p, L = this.level;
    this.t += dt;
    this.drift(dt);
    if (this.arrive > 0) {                                   // drifting in to the landing
      p.v = Math.max(0, p.v - 9 * dt); p.z += p.v * dt; p.vx *= 0.95;
      this.follow(dt);
      if ((this.arrive -= dt) <= 0) s.completeLevel();
      return;
    }
    const dir = this.readDir();
    if (dir !== this.lastDir) { if (dir) this.sfx('paddle', -dir * 0.6); this.lastDir = dir; }
    for (const e of sim.step(dir, dt)) {
      if (e.type === 'bank') {
        s.resetCombo(); this.sfx('bank', e.side * 0.7); s.fx.shake(4, 0.2);
        this.splash(e.side > 0 ? W * 0.7 : W * 0.3, RAFT_Y - 10, 14, '#d9f5f0');
      } else if (e.type === 'flip') {
        this.sfx('flip'); s.fx.shake(9, 0.4); s.fx.flash('#bfe9ff');
        this.splash(W / 2, RAFT_Y - 20, 50, '#e0fbff');
        s.fx.text(W / 2, RAFT_Y - 150, 'FLIPPED!', { color: '#fca5a5', size: 30, life: 1.2 });
        return s.hurt();
      } else if (e.type === 'flag') {
        s.award(50 * L, W / 2, RAFT_Y - 170, { chain: true, color: '#86efac', size: 22 });
        this.sfx('flag');
      } else if (e.type === 'fruit') {
        s.award(25 * L, W / 2, RAFT_Y - 120, { chain: true, color: '#fdba74' });
        this.sfx('fruit', this.nuts++);
        this.splash(W / 2, RAFT_Y - 50, 8, '#fb923c');
      } else if (e.type === 'finish') {
        this.arrive = ARRIVE_T;
        s.award(200 * L, W / 2, RAFT_Y - 200, { chain: true, color: '#fde047', size: 26 });
        if (this.flawless) { s.award(100 * L, W / 2, RAFT_Y - 240, { chain: false, color: '#fef08a' }); s.unlock('clean'); }
        s.unlock('landing');
        if (L === FINAL_LEVEL) s.unlock('allrivers');
        this.sfx('win');
      }
    }
    this.closeShaves();
    this.follow(dt);
    this.soundscape(dt);
    // spray off the raft's sides
    if (Math.random() < 0.4 + p.v / 60) this.splash(W / 2 + (Math.random() < 0.5 ? -1 : 1) * 58, RAFT_Y - 4, 1, '#ecfeff');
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
    if ((this.waterT -= dt) <= 0) { this.waterT = 0.3; this.sfx('water', clamp((p.v - 10) / 10, 0, 1)); }
    if ((this.ambT -= dt) <= 0) { this.ambT = 1.5 + Math.random() * 3; this.sfx('bird', Math.random() * 1.6 - 0.8); }
  }
  splash(x, y, n, col) {
    for (let i = 0; i < n; i++) this.spray.push({ x: x + (Math.random() - 0.5) * 30, y, vx: (Math.random() - 0.5) * 200, vy: -60 - Math.random() * 200, r: 1.5 + Math.random() * 3, life: 0.6 + Math.random() * 0.3, col });
  }
  idle(dt) { this.t += dt; this.drift(dt); }
  drift(dt) {
    for (const c of this.spray) { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 500 * dt; c.life -= dt; }
    if (this.spray.length) this.spray = this.spray.filter((c) => c.life > 0);
  }

  // ── Drawing ──────────────────────────────────────────────────
  /** Screen position and scale of a point (x across, y up, z down the river), or null behind the camera. */
  project(x, y, z) {
    const p = this.sim.p, d = z - (p.z - BACK);
    if (d < 0.8) return null;
    const sc = F / d;
    return [W / 2 + (x + bendAt(this.seed, z) - bendAt(this.seed, p.z) - this.camX) * sc, HORIZON + (CAM_H - y) * sc, sc, d];
  }

  render(ctx) {
    const s = this.s, band = s.bands?.bottom || 0, bottom = H + band, p = this.sim.p;
    this.drawSky(ctx);
    this.drawRiver(ctx, bottom);
    // everything on the river, far to near
    const z0 = p.z - BACK + 1, z1 = p.z + FAR, list = [], r = this.river;
    for (const o of r.rocks) if (o.z > z0 && o.z < z1) list.push({ z: o.z, f: () => this.drawRock(ctx, o) });
    for (const q of r.fruit) if (!q.got && q.z > z0 && q.z < z1) list.push({ z: q.z, f: () => this.drawMango(ctx, q) });
    for (const f of r.flags) if (f.z > z0 && f.z < z1) list.push({ z: f.z, f: () => this.drawFlag(ctx, f) });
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
    const sway = (bendAt(this.seed, this.sim.p.z + 400) - bendAt(this.seed, this.sim.p.z)) * 4;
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

  drawRock(ctx, o) {
    const q = this.project(o.x, 0, o.z);
    if (!q || q[0] < -100 || q[0] > W + 100) return;
    const [x, y, sc] = q, w = o.r * sc, h = o.r * sc * 0.85;
    ctx.fillStyle = 'rgba(240,253,250,.8)'; ctx.beginPath(); ctx.ellipse(x, y, w * 1.3, Math.max(1.5, w * 0.22), 0, 0, TAU); ctx.fill();   // foam round it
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
    g.addColorStop(0, '#fde047'); g.addColorStop(0.6, '#f97316'); g.addColorStop(1, '#c2410c');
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

  /** The bamboo raft and its capybara, from behind; it leans into its steering. */
  drawRaft(ctx) {
    const s = this.s, p = this.sim.p, gold = s.gold, bob = Math.sin(this.t * 7) * 2 + Math.sin(this.t * 3.1) * 1.5;
    const x = W / 2 + (p.x - this.camX) * (F / BACK), y = RAFT_Y + bob, tilt = this.lean * 0.12;
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
    // the raft: six bamboo poles lashed together, seen from behind and a little above
    ctx.fillStyle = 'rgba(10,40,40,.3)'; ctx.beginPath(); ctx.ellipse(0, 8, 70, 12, 0, 0, TAU); ctx.fill();
    for (let i = 0; i < 6; i++) {
      const bx = -60 + i * 20;
      const g = ctx.createLinearGradient(bx, 0, bx + 18, 0);
      g.addColorStop(0, '#a3a44a'); g.addColorStop(0.5, '#d9d27a'); g.addColorStop(1, '#8a8a36');
      ctx.fillStyle = g; roundRect(ctx, bx, -34, 18, 40, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(80,80,20,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx + 1, -14); ctx.lineTo(bx + 17, -14); ctx.stroke();
    }
    ctx.fillStyle = '#7c5a2e'; ctx.fillRect(-62, -26, 124, 4); ctx.fillRect(-62, -6, 124, 4);   // lashings
    // the capybara, sitting, seen from behind: a big round brown body, small ears, a paddle
    const fur = gold ? '#f59e0b' : '#8b5a2b', furHi = gold ? '#fde68a' : '#b07a45', furLo = gold ? '#b45309' : '#5c3a1a';
    const by = -58 + Math.sin(this.t * 7 + 1) * 1.2;
    const bg = ctx.createRadialGradient(-8, by - 14, 4, 0, by, 36);
    bg.addColorStop(0, furHi); bg.addColorStop(0.7, fur); bg.addColorStop(1, furLo);
    ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, by, 30, 28, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, by - 34, 19, 16, 0, 0, TAU); ctx.fill();   // head
    ctx.fillStyle = furLo;
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * 12, by - 47, 5, 4, sd * 0.3, 0, TAU); ctx.fill(); }   // ears
    ctx.strokeStyle = 'rgba(60,30,10,.35)'; ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-14 + i * 6, by - 10); ctx.lineTo(-16 + i * 6, by + 6); ctx.stroke(); }   // fur strokes
    // the paddle: dipped on the side it steers to, swung round on the other when it changes
    const side = p.steer || (Math.sin(this.t * 2.2) > 0 ? 1 : -1), stroke = Math.sin(this.t * (p.steer ? 9 : 3));
    const px = side * 34, py = by - 8, ang = side * (0.5 + 0.3 * stroke);
    ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
    ctx.strokeStyle = '#7c4a1e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 46); ctx.stroke();
    ctx.fillStyle = '#9a5b25'; ctx.beginPath(); ctx.ellipse(0, 52, 7, 14, 0, 0, TAU); ctx.fill();
    ctx.restore();
    ctx.fillStyle = furLo; ctx.beginPath(); ctx.ellipse(side * 26, by - 4, 8, 6, 0, 0, TAU); ctx.fill();   // its arm on the paddle
    if (gold) { ctx.fillStyle = `rgba(255,247,214,${0.25 + 0.2 * Math.sin(this.t * 4)})`; ctx.beginPath(); ctx.ellipse(-8, by - 18, 9, 6, -0.4, 0, TAU); ctx.fill(); }
    ctx.restore();
    if (p.steer && Math.random() < 0.6) this.splash(x + p.steer * 60, RAFT_Y + 8, 1, '#e0fbff');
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
