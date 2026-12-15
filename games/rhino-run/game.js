// ─────────────────────────────────────────────────────────────
//  RHINO RUN — Zone 7 (Emerald Wilds), slot 41: a top-down charge up a jungle trail.
//
//  The rhino always runs. ← → steer. HOLD to CHARGE: faster, and a charge smashes bamboo walls, but a
//  charging rhino steers stiffly and the charge runs on stamina. Let go and it trots, turning sharply.
//  A tree is a crash (a life, back to the last salt lick); a wall met without a charge is a bonk (time
//  lost, no life). Mud slows it down. Melons and smashed walls score; the waterhole ends the trail.
//  From trail 4 boulders sit on the trail (charge through them for points, or steer round); from trail 6
//  pit traps hide under leaves (a fall is a crash). Beat the trail's pace (a ghost on the progress bar)
//  for a bonus at the waterhole: charging is how to beat it.
//
//  Gameplay randomness only from s.rng (Daily Challenge). Rules, trail generation and the rhino's
//  movement live in world.js, shared with check.mjs, test.mjs and bench.mjs.
// ─────────────────────────────────────────────────────────────
import { runGame, roundRect, clamp } from '../../assets/js/engine.js';
import { drawIcemanCameo } from '../../assets/js/iceman-cameo.js';
import { W, H, R, WALL_D, CHARGE_K, RhinoSim, makeTrail, edgesAt, MELON_R, FINAL_LEVEL, PACE_PTS, paceOf, STAMP_GAP } from './world.js';

const TAU = Math.PI * 2;
const RY = H - 200;                   // screen y of the rhino
const PANEL = 104;                    // height of the touch buttons when they sit on the picture
const FINISH_T = 1.4;                 // s trotting into the waterhole
const hash = (n) => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };

const _ = null;
// a driving kalimba riff over A minor / G / F / E (one MIDI note or null per eighth)
const TUNE = [
  69, _, 72, 69, 76, _, 74, 72,   67, _, 71, 67, 74, _, 72, 71,
  65, _, 69, 65, 72, _, 71, 69,   68, _, 71, _, 76, _, 74, _,
  69, _, 72, 69, 76, _, 77, 76,   74, _, 71, 67, 74, _, 76, 74,
  72, _, 69, _, 65, 67, 69, _,    68, _, 64, _, 68, 71, 76, _,
];
const MUSIC = { bpm: 132, style: 'stampede', kit: 'jungle', lead: 'triangle', arp: [0, 2, 1, 2, 0, 2, 1, 3], oct: [12, 12, 24, 12, 12, 12, 24, 12], melody: TUNE };

const LEVEL_INFO = {
  1: 'The rhino always runs. Steer with ← →. HOLD Space (or CHARGE) to charge through the bamboo walls!',
  2: 'A charge is fast but stiff to steer, and the stamina bar runs down. Let go to trot and turn sharply.',
  3: 'Mud! It slows you right down and you can\'t charge in it. Go round.',
  4: 'Boulders! Charge straight through one for points, or trot round it. A trot into it is a bonk.',
  5: 'Beat the pace (the white ghost on the bar at the top) for a bonus at the waterhole. Charging gets you there first.',
  6: 'Pit traps under the leaves! Look for the patch of dry leaves and sticks, and go round it.',
};
const STAMPEDE_INFO = 'STAMPEDE! A buffalo herd is right behind you and it runs faster than you trot. Charge whenever the bar is full to stay ahead!';

runGame({
  id: 'rhino-run',
  width: W, height: H,
  lives: 3,
  extend: { maxH: 900, topShare: 0 },
  finalLevel: FINAL_LEVEL,
  bonusLevels: [],
  comboWindow: 0,
  comboStep: 3,
  maxMultiplier: 5,
  music: MUSIC,
  levelName: 'Trail',
  levelTitle: (level) => `Trail ${level}`,
  winTitle: 'You ran every trail!',
  clearText: 'AT THE WATERHOLE!',
  levelInfo: (level) => (level % 5 === 0 ? STAMPEDE_INFO : LEVEL_INFO[level]) || 'Longer trails, more trees, faster legs.',
  titleHint: 'Steer up the jungle trail. Hold to charge through bamboo walls, let go to turn round the trees.',
  create: (shell) => new RhinoRun(shell),
});

// ── Sounds (all synthesised) ─────────────────────────────────
const SFX = {
  snort: (S) => { S.noise({ dur: 0.22, vol: 0.12, freq: 700, to: 300, type: 'bandpass' }); S.tone({ freq: 110, to: 70, dur: 0.2, type: 'sawtooth', vol: 0.05 }); },
  smash: (S) => { for (let i = 0; i < 5; i++) S.noise({ dur: 0.09, vol: 0.12, freq: 1800 + i * 300, type: 'bandpass', delay: i * 0.035 }); S.tone({ freq: 160, to: 60, dur: 0.25, type: 'triangle', vol: 0.16 }); },
  bonk: (S) => { S.tone({ freq: 220, to: 90, dur: 0.25, type: 'square', vol: 0.08 }); S.noise({ dur: 0.18, vol: 0.12, freq: 900, type: 'lowpass' }); },
  crash: (S) => { S.noise({ dur: 0.6, vol: 0.22, freq: 600, to: 120, type: 'lowpass' }); S.tone({ freq: 140, to: 40, dur: 0.5, type: 'sawtooth', vol: 0.1 }); for (let i = 0; i < 4; i++) S.noise({ dur: 0.08, vol: 0.06, freq: 3000, type: 'bandpass', delay: 0.1 + i * 0.07 }); },
  melon: (S, k = 0) => { S.noise({ dur: 0.07, vol: 0.1, freq: 1500, type: 'bandpass' }); S.tone({ freq: S.note(76 + Math.min(k, 8)), dur: 0.18, type: 'sine', vol: 0.11, delay: 0.02 }); },
  lick: (S) => [0, 4, 7, 12].forEach((d, i) => S.tone({ freq: S.note(69 + d), dur: 0.2, type: 'triangle', vol: 0.09, delay: i * 0.06 })),
  tired: (S) => { for (let i = 0; i < 3; i++) S.noise({ dur: 0.12, vol: 0.05, freq: 1200, to: 600, type: 'bandpass', delay: i * 0.18 }); },
  step: (S, k = 1) => S.noise({ dur: 0.06, vol: 0.025 * k, freq: 220, type: 'lowpass' }),
  scrape: (S, pan) => S.noise({ dur: 0.2, vol: 0.06, freq: 2600, to: 1200, type: 'bandpass', pan }),
  rock: (S) => { S.noise({ dur: 0.35, vol: 0.2, freq: 500, to: 150, type: 'lowpass' }); for (let i = 0; i < 6; i++) S.noise({ dur: 0.05, vol: 0.08, freq: 2400 - i * 200, type: 'bandpass', delay: 0.04 + i * 0.045 }); S.tone({ freq: 90, to: 45, dur: 0.3, type: 'sine', vol: 0.2 }); },
  pit: (S) => { S.noise({ dur: 0.25, vol: 0.14, freq: 3000, to: 900, type: 'bandpass' }); S.tone({ freq: 420, to: 70, dur: 0.7, type: 'triangle', vol: 0.12, delay: 0.05 }); S.noise({ dur: 0.4, vol: 0.18, freq: 300, type: 'lowpass', delay: 0.55 }); },
  bird: (S, k = 0) => { const b = [84, 88, 91][k % 3]; for (let i = 0; i < 3; i++) S.tone({ freq: S.note(b + (i % 2) * 3), to: S.note(b + 5), dur: 0.07, type: 'sine', vol: 0.025, delay: i * 0.11, pan: (k % 2 ? 0.6 : -0.6) }); },
  rumble: (S, k = 0.5) => { S.noise({ dur: 0.3, vol: 0.05 + 0.12 * k, freq: 140 + 80 * k, type: 'lowpass' }); S.tone({ freq: 48 + 10 * k, dur: 0.25, type: 'sine', vol: 0.06 + 0.12 * k }); },
  trample: (S) => { for (let i = 0; i < 8; i++) S.noise({ dur: 0.12, vol: 0.16, freq: 260 + (i % 3) * 120, type: 'lowpass', delay: i * 0.07 }); S.tone({ freq: 160, to: 50, dur: 0.6, type: 'sawtooth', vol: 0.08 }); },
  splash: (S) => { S.noise({ dur: 0.7, vol: 0.18, freq: 1800, to: 400, type: 'bandpass' }); [0, 4, 7, 12, 16].forEach((d, i) => S.tone({ freq: S.note(72 + d), dur: 0.24, type: 'triangle', vol: 0.08, delay: 0.25 + i * 0.07 })); },
};

class RhinoRun {
  constructor(s) {
    this.s = s; this.t = 0; this.touchSeen = false; this.flies = null; this.bird = null;
    this.dust = []; this.bits = [];
    this.layout();
    this.startLevel(1);
  }
  sfx(name, ...a) { try { SFX[name](this.s.sound, ...a); } catch { /* no audio */ } }

  startLevel(level) {
    this.level = level;
    this.trail = makeTrail(level, this.s.rng);
    this.sim = new RhinoSim(this.trail);
    this.camZ = this.sim.p.z;
    this.finish = 0; this.clean = true; this.smashed = 0; this.rocks = 0; this.gait = 0;
    this.pace = paceOf(this.trail);
    this.dust = []; this.bits = []; this.lastSteer = 0;
    this.layout();
  }
  onLifeLost() { this.sim.restart(); this.camZ = this.sim.p.z; this.dust = []; }

  // ── Layout and input ─────────────────────────────────────────
  touchUI() { return this.s.coarse || this.touchSeen; }
  layout() {
    const band = this.s.bands?.bottom || 0, inBand = band >= 150;
    const cy = inBand ? H + band * 0.5 : H - PANEL / 2, r = inBand ? 46 : 40;
    // kept 30 px clear of the screen's side edges: iPhones start their own swipes there
    this.ctl = { left: { x: 30 + r, y: cy, r }, right: { x: 30 + r * 3 + 16, y: cy, r }, charge: { x: W - 30 - r - 8, y: cy, r: r + 8 } };
  }
  onBandsChange() { this.layout(); }
  onAction(a) { if (a === 'press' && this.s.coarse) this.touchSeen = true; }
  /** Which buttons fingers rest on (the engine lets go of fingers a phone forgot to report lifting). */
  buttons() {
    const on = { left: false, right: false, charge: false }, C = this.ctl;
    if (!this.touchUI()) return on;
    for (const q of this.s.input.pointers.values()) for (const k of Object.keys(on)) if (Math.hypot(q.x - C[k].x, q.y - C[k].y) < C[k].r + 18) on[k] = true;
    return on;
  }
  read() {
    const i = this.s.input, b = this.btnOn = this.buttons();
    const left = i.isDown('left') || b.left, right = i.isDown('right') || b.right;
    // the charge: Space, the CHARGE button, or (on a computer) the mouse button held
    const mouse = !this.touchUI() && [...i.pointers.values()].length > 0;
    return { steer: (right ? 1 : 0) - (left ? 1 : 0), charge: i.isDown('action') || i.isDown('up') || b.charge || mouse };
  }

  // ── Play ─────────────────────────────────────────────────────
  update(dt) {
    const s = this.s, sim = this.sim, p = sim.p, L = this.level;
    this.t += dt;
    this.cosmetics(dt);
    if (this.finish > 0) {                                    // trotting into the waterhole
      p.z += p.v * 0.5 * dt; p.v *= 0.985;
      this.camZ += (p.z - this.camZ) * Math.min(1, dt * 4);
      if ((this.finish -= dt) <= 0) s.completeLevel();
      return;
    }
    if (sim.crashed) return;
    const { steer, charge } = this.read();
    for (const e of sim.step(steer, charge, dt)) {
      if (e.type === 'charge') { this.sfx('snort'); }
      else if (e.type === 'smash' && e.rock) {
        const o = e.rock, y = this.sy(o.z);
        s.award(20 * L, o.x, y - 30, { chain: true, color: '#e7e5e4', size: 20 });
        s.fx.shake(8, 0.3); this.sfx('rock');
        for (let k = 0; k < 18; k++) this.bits.push({ rock: true, x: o.x + (Math.random() - 0.5) * o.r, z: o.z + (Math.random() - 0.5) * o.r, vx: (Math.random() - 0.5) * 320, vz: 60 + Math.random() * 300, a: Math.random() * TAU, w: (Math.random() - 0.5) * 10, t: 0, s: 4 + Math.random() * 7 });
        if (++this.rocks >= 3) s.unlock('rocks');
      } else if (e.type === 'smash') {
        const w = e.wall, y = this.sy(w.z);
        this.smashed++;
        s.award(30 * L, p.x, y - 30, { chain: true, color: '#bef264', size: 22 });
        s.fx.shake(6, 0.25); this.sfx('smash');
        for (let k = 0; k < 26; k++) this.bits.push({ x: p.x + (Math.random() - 0.5) * 120, z: w.z + Math.random() * WALL_D, vx: (Math.random() - 0.5) * 260, vz: 80 + Math.random() * 260, a: Math.random() * TAU, w: (Math.random() - 0.5) * 12, t: 0 });
        s.unlock('smash');
        if (this.smashed >= 5) s.unlock('smash5');
      } else if (e.type === 'bonk') {
        s.resetCombo(); this.sfx('bonk'); s.fx.shake(5, 0.2);
        s.fx.text(p.x, RY - 70, e.rock ? 'BONK! Charge it or go round!' : 'BONK! Charge it!', { color: '#fde68a', size: 22, life: 1 });
      } else if (e.type === 'crash') {
        this.clean = false; s.resetCombo();
        if (e.herd) { this.sfx('trample'); s.fx.shake(14, 0.6); s.fx.flash('#d6d3d1'); }
        else if (e.pit) { this.sfx('pit'); s.fx.shake(6, 0.35); s.fx.flash('#fed7aa'); }
        else { this.sfx('crash'); s.fx.shake(10, 0.45); s.fx.flash('#fecaca'); }
        s.fx.text(p.x, RY - 80, e.herd ? 'TRAMPLED!' : e.pit ? 'IN A PIT!' : 'CRASH!', { color: '#fca5a5', size: 30, life: 1.2 });
        return s.hurt();
      } else if (e.type === 'melon') {
        const m = e.melon;
        s.award(25 * L, m.x, this.sy(m.z) - 20, { chain: true, color: '#86efac' });
        this.sfx('melon', s.comboCount);
        s.fx.burst(m.x, this.sy(m.z), { color: '#f87171', count: 10, speed: 120, life: 0.4 });
        if (this.trail.melons.every((q) => q.got)) s.unlock('melons');
      } else if (e.type === 'lick') {
        s.award(50 * L, W / 2, RY - 140, { chain: true, color: '#e9d5ff', size: 20 });
        s.fx.text(W / 2, RY - 170, 'SALT LICK ✓', { color: '#f5f3ff', size: 18, life: 1 });
        this.sfx('lick');
      } else if (e.type === 'tired') { this.sfx('tired'); }
      else if (e.type === 'scrape' && this.t - (this.scrapeT || 0) > 0.3) { this.scrapeT = this.t; this.sfx('scrape', e.side * 0.7); }
      else if (e.type === 'finish') {
        s.award(200 * L, W / 2, RY - 220, { color: '#7dd3fc', size: 26 });
        if (this.clean) { s.award(100 * L, W / 2, RY - 190, { color: '#bae6fd', size: 20 }); if (L >= 3) s.unlock('clean'); }
        if (this.trail.stampede && this.clean) {
          s.award(150 * L, W / 2, RY - 320, { color: '#fdba74', size: 24 });
          s.fx.text(W / 2, RY - 350, 'OUTRAN THE HERD!', { color: '#fed7aa', size: 22, life: 1.6 });
          s.unlock('stampede');
        }
        const under = this.pace - sim.time;
        if (under > 0) {
          const secs = Math.ceil(under);
          s.award(PACE_PTS * L * secs, W / 2, RY - 260, { color: '#fef08a', size: 22 });
          s.fx.text(W / 2, RY - 290, `BEAT THE PACE by ${under.toFixed(1)} s`, { color: '#fef9c3', size: 18, life: 1.6 });
          if (L >= 3) s.unlock('pace');
        }
        s.unlock('waterhole'); if (L >= FINAL_LEVEL) s.unlock('alltrails');
        this.sfx('splash'); this.finish = FINISH_T;
      }
    }
    // the camera keeps the rhino low on the screen; after a bonk it eases back rather than jumping
    this.camZ += (p.z - this.camZ) * Math.min(1, dt * (p.stun > 0 ? 5 : 14));
  }

  cosmetics(dt) {
    const p = this.sim.p;
    // hoof beats and dust
    const fast = p.v / (this.trail.trot * CHARGE_K);
    if (p.v > 20 && !this.sim.crashed) {
      const g0 = this.gait; this.gait += dt * (4 + 7 * fast);
      if (Math.floor(g0 * 2) !== Math.floor(this.gait * 2)) this.sfx('step', 0.6 + fast);
      if (Math.random() < dt * (p.charging ? 40 : 8)) this.dust.push({ x: p.x + (Math.random() - 0.5) * 26, z: p.z - R * 0.9, r: 6 + Math.random() * 6, t: 0, life: 0.5 + Math.random() * 0.4, mud: p.mud });
    }
    // the stampede: a rumble that grows as the herd closes in, and dust thrown up ahead of it
    const sim = this.sim;
    if (sim.herd != null && !sim.done) {
      const gap = p.z - sim.herd, k = Math.max(0, Math.min(1, 1 - gap / (STAMP_GAP * 1.4)));
      if ((this.rumbleT = (this.rumbleT || 0) - dt) <= 0) { this.rumbleT = 0.26 - 0.12 * k; this.sfx('rumble', k); }
      if (k > 0.55) this.s.fx.shake(1.5 + 4 * (k - 0.55), 0.1);
      const [l, r] = edgesAt(this.trail, Math.max(0, sim.herd));
      if (Math.random() < dt * 30) this.dust.push({ x: l + Math.random() * (r - l), z: sim.herd + 6, r: 10 + Math.random() * 12, t: 0, life: 0.8 + Math.random() * 0.5 });
    }
    if ((this.birdT = (this.birdT ?? 3) - dt) <= 0) { this.birdT = 3 + Math.random() * 5; this.sfx('bird', Math.floor(Math.random() * 6)); }   // jungle birdsong
    if (!this.flies) this.flies = Array.from({ length: 3 }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: 0, vy: 0, ph: Math.random() * 9, c: ['#fde047', '#38bdf8', '#fb7185'][Math.floor(Math.random() * 3)] }));
    for (const b of this.flies) {                            // butterflies flutter along with the scene
      b.vx += (Math.random() - 0.5) * 300 * dt; b.vy += (Math.random() - 0.5) * 300 * dt; b.vx *= 0.96; b.vy *= 0.96;
      b.x += b.vx * dt; b.y += (b.vy + p.v * 0.9) * dt;
      if (b.y > H + 40 || b.x < -30 || b.x > W + 30) { b.y = -20; b.x = 40 + Math.random() * (W - 80); }
    }
    if (this.bird) { const bd = this.bird; bd.x += Math.cos(bd.a) * 260 * dt; bd.y += Math.sin(bd.a) * 260 * dt + p.v * 0.3 * dt; if (bd.x < -80 || bd.x > W + 80) this.bird = null; }
    else if (Math.random() < dt * 0.06) { const fromL = Math.random() < 0.5; this.bird = { x: fromL ? -60 : W + 60, y: 80 + Math.random() * 300, a: fromL ? 0.15 : Math.PI - 0.15 }; }
    for (const d of this.dust) { d.t += dt; d.r += dt * 24; }
    this.dust = this.dust.filter((d) => d.t < d.life);
    for (const b of this.bits) { b.t += dt; b.x += b.vx * dt; b.z += b.vz * dt; b.vx *= 0.96; b.vz *= 0.94; b.a += b.w * dt; }
    this.bits = this.bits.filter((b) => b.t < 1.6);
  }

  /** Screen y of a point z up the trail. */
  sy(z) { return RY - (z - this.camZ); }

  // ── Drawing ──────────────────────────────────────────────────
  render(ctx) {
    const band = this.s.bands?.bottom || 0, bottom = H + band, t = this.trail, z0 = this.camZ - (bottom - RY) - 40, z1 = this.camZ + RY + 60;
    // the jungle floor all round, then the trail
    ctx.fillStyle = '#14361d'; ctx.fillRect(0, 0, W, bottom);
    ctx.fillStyle = '#7c5a36';
    ctx.beginPath();
    for (let z = z0; z <= z1; z += 10) { const [l] = edgesAt(t, Math.max(0, z)); ctx.lineTo(l, this.sy(z)); }
    for (let z = z1; z >= z0; z -= 10) { const [, r] = edgesAt(t, Math.max(0, z)); ctx.lineTo(r, this.sy(z)); }
    ctx.closePath(); ctx.fill();
    // the trail's texture: hoof-worn ruts and pebbles (fixed to the ground: hashed from z)
    for (let zz = Math.floor(z0 / 26) * 26; zz < z1; zz += 26) {
      const h = hash(zz | 0), [l, r] = edgesAt(t, Math.max(0, zz)), x = l + 20 + h * (r - l - 40), y = this.sy(zz);
      ctx.fillStyle = h < 0.5 ? 'rgba(60,40,20,.35)' : 'rgba(180,150,110,.25)';
      ctx.beginPath(); ctx.ellipse(x, y, 3 + h * 6, 2 + h * 3, h * 3, 0, TAU); ctx.fill();
    }
    // the thicket along the edges
    for (let zz = Math.floor(z0 / 34) * 34; zz < z1; zz += 34) {
      const [l, r] = edgesAt(t, Math.max(0, zz)), y = this.sy(zz);
      for (const [x, side] of [[l, -1], [r, 1]]) {
        const h = hash((zz | 0) * 3 + side + 7);
        ctx.fillStyle = h < 0.5 ? '#1f5130' : '#276238';
        ctx.beginPath(); ctx.arc(x + side * (6 + h * 10), y, 22 + h * 14, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(163,230,53,.12)'; ctx.beginPath(); ctx.arc(x + side * (2 + h * 8) - 6, y - 6, 10 + h * 6, 0, TAU); ctx.fill();
      }
    }
    // flowers and ferns in the thicket (fixed to the ground: hashed from z)
    for (let zz = Math.floor(z0 / 22) * 22; zz < z1; zz += 22) {
      const [l, r] = edgesAt(t, Math.max(0, zz)), y = this.sy(zz);
      for (const side of [-1, 1]) {
        const h = hash((zz | 0) * 5 + side * 3 + 11), x = (side < 0 ? l : r) + side * (4 + h * 26);
        if (h < 0.3) {                                                  // a flower
          ctx.fillStyle = ['#f472b6', '#fb923c', '#facc15', '#e879f9'][Math.floor(h * 13) % 4];
          for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + h * 4; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 3.5, y + Math.sin(a) * 3.5, 2.6, 0, TAU); ctx.fill(); }
          ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(x, y, 1.8, 0, TAU); ctx.fill();
        } else if (h > 0.72) {                                          // a fern, swaying a little
          ctx.strokeStyle = 'rgba(132,204,22,.7)'; ctx.lineWidth = 2;
          const sw = Math.sin(this.t * 1.6 + h * 20) * 0.12;
          for (let k = -2; k <= 2; k++) { const a = -Math.PI / 2 + side * 0.6 + k * 0.35 + sw; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8 - 2, x + Math.cos(a) * 15, y + Math.sin(a) * 15); ctx.stroke(); }
        }
      }
    }
    // the waterhole at the end of the trail
    const wy = this.sy(t.len + 120);
    if (wy > -260) {
      const g = ctx.createRadialGradient(W / 2, wy, 20, W / 2, wy, 260);
      g.addColorStop(0, '#38bdf8'); g.addColorStop(0.7, '#0e7490'); g.addColorStop(1, '#155e75');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(W / 2, wy, 250, 150, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(224,242,254,.4)'; ctx.lineWidth = 2;
      for (let k = 0; k < 3; k++) { const rr = ((this.t * 30 + k * 40) % 120); ctx.beginPath(); ctx.ellipse(W / 2, wy, 60 + rr, 30 + rr * 0.6, 0, 0, TAU); ctx.stroke(); }
      // the Iceman waits at the waterhole, cooling his feet
      const done = this.finish > 0;
      drawIcemanCameo(ctx, W / 2 + 175, wy + 118, { h: 46, t: this.t, face: -1, cheer: done ? 1 : 0, say: done ? 'NICE!' : '', heat: 0.5 });
    }
    // mud
    for (const m of t.mud) {
      const y = this.sy(m.z); if (y < -60 || y > bottom + 60) continue;
      ctx.fillStyle = '#3f2a14'; ctx.beginPath(); ctx.ellipse(m.x, y, m.rx, m.rz, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(120,85,50,.6)'; ctx.beginPath(); ctx.ellipse(m.x - m.rx * 0.2, y - m.rz * 0.25, m.rx * 0.5, m.rz * 0.3, 0, 0, TAU); ctx.fill();
      for (let k = 0; k < 3; k++) { const u = (this.t * 0.7 + k / 3 + m.x * 0.01) % 1; ctx.strokeStyle = `rgba(200,170,120,${0.5 * (1 - u)})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(m.x + (k - 1) * m.rx * 0.4, y + (k % 2 ? 6 : -4), 2 + u * 5, 0, TAU); ctx.stroke(); }
    }
    // pit traps: a patch of dry leaves and sticks over a dark hole (an open pit once fallen in)
    for (const q of t.pits) {
      const y = this.sy(q.z); if (y < -60 || y > bottom + 60) continue;
      const open = this.sim.fell && this.sim.crashed && Math.abs(q.z - this.sim.p.z) < 80;
      ctx.fillStyle = 'rgba(30,20,10,.35)'; ctx.beginPath(); ctx.ellipse(q.x, y, q.rx + 5, q.rz + 4, 0, 0, TAU); ctx.fill();
      if (open) { ctx.fillStyle = '#0c0a09'; ctx.beginPath(); ctx.ellipse(q.x, y, q.rx, q.rz, 0, 0, TAU); ctx.fill(); continue; }
      ctx.fillStyle = '#a16207'; ctx.beginPath(); ctx.ellipse(q.x, y, q.rx, q.rz, 0, 0, TAU); ctx.fill();
      for (let k = 0; k < 14; k++) {
        const h = hash((q.x * 31 + q.z * 7 + k * 13) | 0), h2 = hash((k * 977 + q.z) | 0);
        const a = h * TAU, d = Math.sqrt(h2) * 0.85, lx = q.x + Math.cos(a) * q.rx * d, ly = y + Math.sin(a) * q.rz * d;
        ctx.fillStyle = ['#ca8a04', '#92400e', '#d97706', '#78350f'][k % 4];
        ctx.beginPath(); ctx.ellipse(lx, ly, 7, 3.5, h2 * 6, 0, TAU); ctx.fill();
      }
      ctx.strokeStyle = '#57534e'; ctx.lineWidth = 2.5;
      for (let k = 0; k < 4; k++) { const h = hash((q.z * 3 + k * 71) | 0), a = h * Math.PI; ctx.beginPath(); ctx.moveTo(q.x - Math.cos(a) * q.rx * 0.9, y - Math.sin(a) * q.rz * 0.9); ctx.lineTo(q.x + Math.cos(a) * q.rx * 0.9, y + Math.sin(a) * q.rz * 0.9); ctx.stroke(); }
    }
    // salt licks
    for (const k of t.licks) {
      const y = this.sy(k.z); if (y < -40 || y > bottom + 40) continue;
      const [l] = edgesAt(t, k.z), passed = this.sim.lick >= k.z;
      ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(l, y - 2, edgesAt(t, k.z)[1] - l, 4);
      ctx.fillStyle = passed ? '#f5d0fe' : '#e7e5e4'; roundRect(ctx, l + 10, y - 12, 26, 20, 5); ctx.fill();
      ctx.strokeStyle = '#78716c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(l + 23, y - 12); ctx.lineTo(l + 23, y - 46); ctx.stroke();
      ctx.fillStyle = passed ? '#a855f7' : '#f97316'; ctx.beginPath(); ctx.moveTo(l + 23, y - 46); ctx.lineTo(l + 45, y - 39 + Math.sin(this.t * 4) * 2); ctx.lineTo(l + 23, y - 32); ctx.fill();
    }
    // melons
    for (const m of t.melons) {
      if (m.got) continue;
      const y = this.sy(m.z); if (y < -30 || y > bottom + 30) continue;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(m.x + 3, y + 4, MELON_R, MELON_R * 0.8, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#16a34a'; ctx.beginPath(); ctx.arc(m.x, y, MELON_R, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#14532d'; ctx.lineWidth = 2.5;
      for (const k of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.ellipse(m.x + k * MELON_R, y, MELON_R * 0.25, MELON_R * 0.95, 0, 0, TAU); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(m.x - 4, y - 5, 3, 0, TAU); ctx.fill();
    }
    // bamboo walls (and the bits of the smashed ones)
    for (const w of t.walls) {
      const y = this.sy(w.z + WALL_D / 2); if (y < -60 || y > bottom + 60) continue;
      if (this.sim.broken.has(w)) {
        ctx.fillStyle = 'rgba(101,163,13,.35)';
        for (let x = w.x0 + 8; x < w.x1; x += 22) { const h = hash((x * 13 + w.z) | 0); if (h < 0.5) { ctx.beginPath(); ctx.ellipse(x, y + (h - 0.25) * 30, 10, 4, h * 3, 0, TAU); ctx.fill(); } }
        continue;
      }
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(w.x0, y + 6, w.x1 - w.x0, 10);
      for (let x = w.x0 + 6, k = 0; x < w.x1; x += 14, k++) {
        const h = hash((k * 31 + w.z) | 0), yy = y + (k % 2 ? -5 : 5);
        ctx.fillStyle = h < 0.5 ? '#84cc16' : '#65a30d'; ctx.beginPath(); ctx.arc(x, yy, 8, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#3f6212'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, yy, 5, 0, TAU); ctx.stroke();
        if (h > 0.6) { ctx.fillStyle = '#a3e635'; ctx.beginPath(); ctx.ellipse(x + 7, yy - 8, 9, 3, -0.6, 0, TAU); ctx.fill(); }
      }
      // a CHARGE! sign as it comes up the screen
      if (y > 40 && y < RY - 60) {
        ctx.fillStyle = `rgba(254,240,138,${0.7 + 0.3 * Math.sin(this.t * 8)})`; ctx.font = '800 14px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('▲ CHARGE ▲', (w.x0 + w.x1) / 2, y - 20);
      }
    }
    // boulders (with a cracked look; smashed ones leave gravel)
    for (const o of t.rocks) {
      const y = this.sy(o.z); if (y < -60 || y > bottom + 60) continue;
      if (this.sim.broken.has(o)) {
        ctx.fillStyle = 'rgba(120,113,108,.5)';
        for (let k = 0; k < 9; k++) { const h = hash((o.z * 5 + k * 37) | 0); ctx.beginPath(); ctx.arc(o.x + (h - 0.5) * o.r * 2.4, y + (hash(k * 11 + o.z) - 0.5) * o.r * 2, 2 + h * 3, 0, TAU); ctx.fill(); }
        continue;
      }
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(o.x + 6, y + 8, o.r * 1.1, o.r * 0.9, 0, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(o.x - o.r * 0.35, y - o.r * 0.4, 3, o.x, y, o.r * 1.1);
      g.addColorStop(0, '#d6d3d1'); g.addColorStop(0.6, '#a8a29e'); g.addColorStop(1, '#57534e');
      ctx.fillStyle = g; ctx.beginPath();
      for (let k = 0; k < 9; k++) { const a = k / 9 * TAU, rr = o.r * (0.88 + 0.12 * hash((o.z + k * 17) | 0)); ctx.lineTo(o.x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(41,37,36,.6)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(o.x - o.r * 0.2, y - o.r * 0.6); ctx.lineTo(o.x, y - o.r * 0.1); ctx.lineTo(o.x + o.r * 0.35, y + o.r * 0.2); ctx.stroke();
      ctx.fillStyle = 'rgba(132,204,22,.5)'; ctx.beginPath(); ctx.ellipse(o.x + o.r * 0.3, y + o.r * 0.5, o.r * 0.35, o.r * 0.18, 0.4, 0, TAU); ctx.fill();   // moss
    }
    for (const b of this.bits) {
      const y = this.sy(b.z);
      ctx.save(); ctx.translate(b.x, y); ctx.rotate(b.a); ctx.globalAlpha = Math.max(0, 1 - b.t / 1.6);
      if (b.rock) { ctx.fillStyle = '#a8a29e'; ctx.beginPath(); ctx.moveTo(-b.s, -b.s * 0.6); ctx.lineTo(b.s, -b.s * 0.3); ctx.lineTo(b.s * 0.4, b.s * 0.7); ctx.lineTo(-b.s * 0.8, b.s * 0.5); ctx.fill(); }
      else { ctx.fillStyle = '#84cc16'; ctx.fillRect(-10, -3, 20, 6); ctx.fillStyle = '#3f6212'; ctx.fillRect(-1, -3, 2, 6); }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // dust (and mud spatter) under the rhino
    for (const d of this.dust) {
      ctx.fillStyle = d.mud ? `rgba(63,42,20,${0.6 * (1 - d.t / d.life)})` : `rgba(214,190,150,${0.45 * (1 - d.t / d.life)})`;
      ctx.beginPath(); ctx.arc(d.x, this.sy(d.z), d.r, 0, TAU); ctx.fill();
    }
    this.drawRhino(ctx);
    if (this.sim.herd != null) this.drawHerd(ctx, bottom);
    // the trees, over everything on the ground (seen from above: their crowns)
    for (const q of t.trees) {
      const y = this.sy(q.z); if (y < -60 || y > bottom + 60) continue;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.arc(q.x + 7, y + 9, q.r * 1.25, 0, TAU); ctx.fill();
      ctx.fillStyle = '#4a3218'; ctx.beginPath(); ctx.arc(q.x, y, q.r * 0.55, 0, TAU); ctx.fill();
      const h = hash((q.x * 7 + q.z) | 0);
      ctx.fillStyle = h < 0.5 ? '#166534' : '#15803d'; ctx.beginPath(); ctx.arc(q.x, y, q.r * 1.12, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(134,239,172,.25)'; ctx.beginPath(); ctx.arc(q.x - q.r * 0.3, y - q.r * 0.35, q.r * 0.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(5,46,22,.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q.x, y, q.r * 1.12, 0, TAU); ctx.stroke();
    }
    this.drawCanopy(ctx, bottom);
    this.drawHud(ctx);
    if (this.touchUI()) this.drawButtons(ctx);
  }

  drawRhino(ctx) {
    const p = this.sim.p, gold = this.s.gold, y = RY + (p.z - this.camZ) * 0 + (this.camZ - p.z) * -1;
    const sy = this.sy(p.z), ch = p.charging ? 1 : 0, crash = this.sim.crashed;
    const sway = p.v > 20 && !crash ? Math.sin(this.gait * TAU) * 0.045 : 0;
    ctx.save(); ctx.translate(p.x, sy); ctx.rotate(p.a + sway);
    if (crash) ctx.rotate(Math.sin(this.t * 30) * 0.15);
    const body = gold ? '#f59e0b' : '#8b8f96', dark = gold ? '#b45309' : '#5b6068', light = gold ? '#fde68a' : '#b8bcc2';
    const g = this.gait * TAU, lunge = ch * 4;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(4, 6, R * 1.0, R * 1.7, 0, 0, TAU); ctx.fill();
    // legs (a gallop: diagonal pairs)
    ctx.fillStyle = dark;
    for (const [lx, lz, ph] of [[-15, -14, 0], [15, -14, Math.PI], [-14, 16, Math.PI], [14, 16, 0]]) {
      const sw = Math.sin(g + ph) * (5 + 5 * ch);
      ctx.beginPath(); ctx.ellipse(lx, lz + sw, 6, 9, 0, 0, TAU); ctx.fill();
    }
    // tail
    ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 30); ctx.quadraticCurveTo(Math.sin(this.t * 9) * 6, 38, Math.sin(this.t * 9 + 1) * 4, 44); ctx.stroke();
    // body
    const bg = ctx.createRadialGradient(-6, -4, 4, 0, 4, 34);
    bg.addColorStop(0, light); bg.addColorStop(1, body);
    ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, 6, R * 0.95, R * 1.55, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 1.5;                                       // skin folds
    for (const yy of [-6, 14]) { ctx.beginPath(); ctx.arc(0, yy, R * 0.9, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
    // head, lowered and pushed forward in a charge
    const bob = p.v > 20 ? Math.sin(this.gait * TAU * 2) * (1.2 + 1.5 * ch) : Math.sin(this.t * 2) * 0.6;   // the head nods with each stride (breathes when still)
    ctx.save(); ctx.translate(0, -26 - lunge + bob);
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, 0, 11, 15, 0, 0, TAU); ctx.fill();
    const flick = (this.t % 3.1) < 0.18 ? Math.sin((this.t % 3.1) / 0.18 * Math.PI) * 0.6 : 0;
    for (const sd of [-1, 1]) { ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(sd * 10, 6, 4, 7, sd * (0.5 + (ch ? 0.5 : 0) + (sd > 0 ? flick : 0)), 0, TAU); ctx.fill(); }   // ears: flat back in a charge, a flick now and then
    ctx.fillStyle = '#f5f0e1';                                                          // two horns
    ctx.beginPath(); ctx.moveTo(-5, -10); ctx.lineTo(0, -28 - ch * 4); ctx.lineTo(5, -10); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-3, -1); ctx.lineTo(0, -10); ctx.lineTo(3, -1); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#111'; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(sd * 8, -3, 1.8, 0, TAU); ctx.fill(); }   // eyes
    if (ch) { ctx.fillStyle = 'rgba(255,255,255,.6)'; for (const sd of [-1, 1]) { const u = (this.t * 4 + (sd > 0 ? 0.5 : 0)) % 1; ctx.beginPath(); ctx.arc(sd * (6 + u * 8), -16 - u * 10, 2 + u * 3, 0, TAU); ctx.fill(); } }   // snorting
    ctx.restore();
    ctx.restore();
    // a charge: speed lines past it
    if (ch && !crash) {
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2;
      for (let k = 0; k < 6; k++) { const h = hash(k * 97 + Math.floor(this.t * 12)), x = p.x - 40 + h * 80, yy = sy + 20 + h * 40; ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x, yy + 26); ctx.stroke(); }
    }
    if (p.stun > 0) {                                      // dazed: birds round its head
      for (let k = 0; k < 3; k++) { const a = this.t * 6 + k * TAU / 3; ctx.fillStyle = '#fde047'; ctx.font = '14px system-ui'; ctx.textAlign = 'center'; ctx.fillText('★', p.x + Math.cos(a) * 20, sy - 40 + Math.sin(a) * 7); }
    }
    void y;
  }

  /** Sun through the canopy: soft dappled light drifting over everything, butterflies, and now and then a bird's
   *  shadow passing over (all cosmetic). */
  drawCanopy(ctx, bottom) {
    ctx.fillStyle = 'rgba(255,244,190,.07)';
    for (let k = 0; k < 7; k++) {
      const x = (hash(k * 41) * W + Math.sin(this.t * 0.2 + k) * 30), zz = k * 160 + hash(k * 7) * 120;
      const y = ((zz - (this.camZ * 0.35) % 1120 + 2240) % 1120) - 200;
      ctx.beginPath(); ctx.ellipse(x, y, 70 + hash(k) * 50, 40 + hash(k * 3) * 30, hash(k * 9) * 3, 0, TAU); ctx.fill();
    }
    for (const b of this.flies || []) {
      const y = b.y, f = Math.abs(Math.sin(this.t * 18 + b.ph));
      ctx.fillStyle = b.c;
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(b.x + sd * 4 * f, y, 4 * f + 1, 3, 0, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#1c1917'; ctx.fillRect(b.x - 0.8, y - 3, 1.6, 6);
    }
    if (this.bird) {
      const bd = this.bird, flap = Math.sin(this.t * 10) * 0.35;
      ctx.save(); ctx.translate(bd.x, bd.y); ctx.rotate(bd.a); ctx.fillStyle = 'rgba(0,0,0,.18)';
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-6, -26 - flap * 20); ctx.lineTo(-2, 0); ctx.lineTo(-6, 26 + flap * 20); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, 0, 16, 5, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }
    void bottom;
  }

  /** The buffalo herd, seen from above: rows of broad dark backs and horns across the trail, behind their dust. */
  drawHerd(ctx, bottom) {
    const sim = this.sim, t = this.trail, front = sim.herd, gap = sim.p.z - front;
    for (let row = 0; row < 5; row++) {
      const z = front - 18 - row * 46, y = this.sy(z);
      if (y < -60 || y > bottom + 70) continue;
      const [l, r] = edgesAt(t, Math.max(0, z)), n = Math.max(3, Math.round((r - l) / 62));
      for (let k = 0; k < n; k++) {
        const h = hash(row * 131 + k * 17), x = l + (k + 0.5) * (r - l) / n + (h - 0.5) * 18;
        const bob = Math.sin(this.t * 14 + h * 9) * 3, yy = y + bob + (h - 0.5) * 16;
        ctx.save(); ctx.translate(x, yy);
        ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(4, 6, 20, 30, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = h < 0.5 ? '#3f2a1d' : '#4a3326'; ctx.beginPath(); ctx.ellipse(0, 4, 18, 27, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2b1d14'; ctx.beginPath(); ctx.ellipse(0, -8, 15, 12, 0, 0, TAU); ctx.fill();          // the hump
        ctx.fillStyle = '#33241a'; ctx.beginPath(); ctx.ellipse(0, -24, 10, 9, 0, 0, TAU); ctx.fill();         // head, down
        ctx.strokeStyle = '#d6cfc4'; ctx.lineWidth = 4; ctx.lineCap = 'round';                               // the horns
        ctx.beginPath(); ctx.moveTo(-6, -27); ctx.quadraticCurveTo(-20, -30, -18, -40); ctx.moveTo(6, -27); ctx.quadraticCurveTo(20, -30, 18, -40); ctx.stroke();
        ctx.restore();
      }
    }
    // the dust they throw up, over their front
    const fy = this.sy(front);
    if (fy < bottom + 60) {
      const [l, r] = edgesAt(t, Math.max(0, front));
      for (let k = 0; k < 9; k++) { const h = hash(k * 53 + Math.floor(this.t * 6)), x = l + (k + 0.5) * (r - l) / 9; ctx.fillStyle = 'rgba(214,190,150,.45)'; ctx.beginPath(); ctx.arc(x + (h - 0.5) * 20, fy - 6 + (h - 0.5) * 10, 22 + h * 14, 0, TAU); ctx.fill(); }
    }
    // off the bottom of the screen: how close it is
    if (fy > bottom - 10 && !sim.done) {
      const k = Math.max(0, Math.min(1, 1 - gap / (STAMP_GAP * 1.4))), pulse = 0.6 + 0.4 * Math.sin(this.t * (6 + 10 * k));
      const by = bottom - (this.touchUI() && (this.s.bands?.bottom || 0) < 150 ? 128 : 26);
      ctx.fillStyle = `rgba(${Math.round(120 + 135 * k)},60,30,${0.55 + 0.35 * pulse})`; roundRect(ctx, W / 2 - 92, by - 15, 184, 28, 14); ctx.fill();
      ctx.fillStyle = '#fff7ed'; ctx.font = '800 13px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`▼ HERD ${Math.max(0, Math.round(gap / 10))} m BEHIND ▼`, W / 2, by);
      ctx.textBaseline = 'alphabetic';
    }
  }

  drawHud(ctx) {
    const p = this.sim.p, t = this.trail;
    // progress up the trail, with the salt licks marked
    ctx.fillStyle = 'rgba(0,0,0,.4)'; roundRect(ctx, 16, 12, W - 32, 14, 7); ctx.fill();
    ctx.fillStyle = '#a3e635'; roundRect(ctx, 16, 12, Math.max(14, (W - 32) * clamp(p.z / t.len, 0, 1)), 14, 7); ctx.fill();
    for (const k of t.licks) { const x = 16 + (W - 32) * k.z / t.len; ctx.fillStyle = this.sim.lick >= k.z ? '#a855f7' : '#f5f5f4'; ctx.fillRect(x - 1.5, 10, 3, 18); }
    // the pace to beat: a ghost running up the bar at the pace's speed
    const gz = clamp(this.sim.time / this.pace, 0, 1), gx = 16 + (W - 32) * gz, ahead = p.z / t.len >= gz;
    ctx.fillStyle = ahead ? 'rgba(255,255,255,.75)' : 'rgba(254,202,202,.95)';
    ctx.beginPath(); ctx.arc(gx, 19, 6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1c1917'; ctx.font = '800 8px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🦏', gx, 19.5);
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 11px system-ui'; ctx.textAlign = 'right'; ctx.fillStyle = ahead ? '#d9f99d' : '#fecaca';
    ctx.fillText(ahead ? 'AHEAD OF THE PACE' : 'BEHIND THE PACE', W - 18, 42);
    // the stamina bar
    const bx = 16, by = 32, bw = 170;
    ctx.fillStyle = 'rgba(0,0,0,.45)'; roundRect(ctx, bx, by, bw, 14, 7); ctx.fill();
    const col = p.tired ? '#f87171' : p.charging ? `rgba(250,204,21,${0.8 + 0.2 * Math.sin(this.t * 20)})` : '#facc15';
    ctx.fillStyle = col; roundRect(ctx, bx, by, Math.max(12, bw * p.stam), 14, 7); ctx.fill();
    ctx.fillStyle = '#1c1917'; ctx.font = '800 10px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(p.tired ? 'PUFFED OUT…' : p.mud ? 'MUD: NO CHARGE' : 'CHARGE', bx + 8, by + 7.5);
    ctx.textBaseline = 'alphabetic';
  }

  drawButtons(ctx) {
    const C = this.ctl, on = this.btnOn || {};
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [k, label] of [['left', '◀'], ['right', '▶'], ['charge', 'CHARGE']]) {
      const b = C[k];
      ctx.fillStyle = on[k] ? (k === 'charge' ? 'rgba(234,179,8,.9)' : 'rgba(132,204,22,.85)') : 'rgba(20,40,20,.6)';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = k === 'charge' ? '800 16px system-ui' : '800 30px system-ui'; ctx.fillText(label, b.x, b.y + 1);
    }
    ctx.textBaseline = 'alphabetic';
  }
}
