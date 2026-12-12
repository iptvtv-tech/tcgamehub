// ─────────────────────────────────────────────────────────────
//  CANOPY GLIDE — Zone 7 (Emerald Wilds), slot 39.
//
//  One button. On a tree, press to leap off the launch branch. In the air,
//  HOLD to tuck in and dive (fast and steep, gaining speed), LET GO to spread
//  out and glide (a slow sink; spare speed swoops you back up). Warm updrafts
//  lift a glide. Land on the next tree's branch (or grab its trunk near
//  it), scamper up to its launch branch, and go again, tree to tree to the nest.
//  Boughs and snags knock you down; the forest floor costs a life (back on the
//  last tree you reached).
//
//  Gameplay randomness comes only from s.rng (Daily Challenge). Rules and level
//  generation live in world.js, shared with check.mjs and bench.mjs.
// ─────────────────────────────────────────────────────────────
import { Scenery } from '../vine-swing/scenery.js';
import { runGame, progressBar, clamp, roundRect } from '../../assets/js/engine.js';
import { W, H, CEIL, FLOOR, BODY, TW, DRAFT_FROM, SNAG_FROM, stepFly, launch, meets, draftAt, makeLevel } from './world.js';

const CLIMB_T = 0.75;        // s to scamper from the landing branch up to the launch branch
// Original music: a soaring tune on a wooden flute over the jungle kit (assets/js/audio.js 'glide').
const _ = null;
const TUNE = [
  74, _, 76, 78, _, 81, _, 78,   76, _, 74, _, 71, _, _, _,
  71, _, 74, 76, _, 78, _, 76,   74, _, _, 69, 71, _, _, _,
  74, _, 76, 78, _, 81, _, 83,   81, _, 78, _, 76, _, 74, _,
  76, _, 78, 76, _, 74, _, 71,   74, _, _, _, _, _, _, _,
];
const MUSIC = { bpm: 108, style: 'glide', lead: 'sine', kit: 'jungle', arp: [0, 2, 1, 2, 3, 2, 1, 2], oct: [12, 12, 12, 12, 12, 12, 12, 12], melody: TUNE };

runGame({
  id: 'canopy-glide',
  width: W, height: H,
  lives: 3,
  comboWindow: 0,
  comboStep: 2,
  maxMultiplier: 5,
  bonusLevels: [],
  extend: { maxH: 900, topShare: 0 },
  music: MUSIC,
  levelInfo: (level) => level === 1 ? 'Tap to leap. In the air, HOLD to dive and LET GO to glide. Land on the next tree\'s branch.'
    : level === SNAG_FROM ? 'Boughs and snags! Dive under them or glide over them.'
    : level === 3 ? 'Dive for speed, then let go: the speed swoops you back up.'
    : level === DRAFT_FROM ? 'Warm updrafts! Glide through the shimmering air to rise.'
    : 'Tree to tree, all the way to the nest.',
  titleHint: 'Hold to dive, let go to glide. Swoop from tree to tree to the nest.',
  create: (shell) => new CanopyGlide(shell),
});

/** Canopy Glide's own sounds (S = the shell's sound). */
const SFX = {
  leap: (S) => { S.noise({ dur: 0.18, vol: 0.08, freq: 3000, to: 1200, type: 'bandpass' }); S.tone({ freq: 700, to: 1100, dur: 0.1, type: 'sine', vol: 0.06 }); },
  dive: (S) => S.noise({ dur: 0.45, vol: 0.07, freq: 700, to: 2200, type: 'bandpass' }),
  swoop: (S) => S.noise({ dur: 0.5, vol: 0.06, freq: 2400, to: 900, type: 'bandpass' }),
  land: (S) => { S.tone({ freq: 240, to: 160, dur: 0.08, type: 'sine', vol: 0.18, attack: 0.002 }); S.noise({ dur: 0.2, vol: 0.08, freq: 3000, to: 1500, type: 'bandpass' }); },
  chitter: (S) => { for (let i = 0; i < 5; i++) S.tone({ freq: 2400 + (i % 2) * 500, dur: 0.035, type: 'square', vol: 0.025, delay: i * 0.05 }); },
  acorn: (S, k = 0) => {
    const b = 76 + [0, 2, 4, 7, 9, 12][Math.min(5, k)];
    S.tone({ freq: S.note(b), dur: 0.2, type: 'sine', vol: 0.15, attack: 0.001 });
    S.tone({ freq: S.note(b) * 3, dur: 0.05, type: 'sine', vol: 0.04, attack: 0.001 });
  },
  draft: (S) => S.noise({ dur: 0.9, vol: 0.05, freq: 400, to: 1600, type: 'bandpass' }),
  bonk: (S) => { S.tone({ freq: 500, to: 220, dur: 0.12, type: 'triangle', vol: 0.18 }); S.noise({ dur: 0.15, vol: 0.12, freq: 1200, type: 'lowpass' }); },
  thud: (S) => { S.tone({ freq: 140, to: 60, dur: 0.25, type: 'sine', vol: 0.25 }); S.noise({ dur: 0.35, vol: 0.15, freq: 600, type: 'lowpass' }); },
  win: (S) => {
    SFX.chitter(S);
    [0, 4, 7, 12, 16, 19, 24].forEach((d, i) => S.tone({ freq: S.note(67 + d), dur: 0.26, type: 'sine', vol: 0.13, delay: 0.2 + i * 0.07, attack: 0.001 }));
  },
};

class CanopyGlide {
  constructor(s) {
    this.s = s; this.t = 0;
    this.scenery = new Scenery();
    this.ferns = Array.from({ length: 90 }, (_, i) => ({ x: i * 70 + Math.random() * 50, h: 18 + Math.random() * 30, ph: Math.random() * 6 }));
    this.startLevel(1);
  }
  sfx(name, ...a) { try { SFX[name](this.s.sound, ...a); } catch { /* no audio */ } }

  startLevel(level) {
    this.level = level;
    const lv = this.lv = makeLevel(level, this.s.rng);
    this.trees = lv.trees; this.obs = lv.obs; this.drafts = lv.drafts; this.fruit = lv.fruit;
    this.nestX = this.trees[this.trees.length - 1].tx;
    this.deaths = 0; this.best = 0; this.cam = 0;
    this.trail = []; this.leaves = []; this.landed = null;
    this.hintT = level === 1 ? 9 : 0;
    this.perch(0);
    this.sfx('chitter');
  }

  /** On tree i, at its launch branch, waiting for a press. */
  perch(i) {
    this.from = i; this.fly = null; this.knock = null; this.climb = null;
    this.waiting = true; this.latch = true; this.dived = false; this.rise = 0;
  }

  held() { const i = this.s.input; return i.isDown('action') || i.pointer.down; }

  onAction(a) {
    if (a !== 'action' && a !== 'press') return;
    this.hintT = Math.min(this.hintT, 4);
    if (this.waiting && !this.climb && !this.landed) this.leap();
  }

  leap() {
    this.waiting = false; this.latch = true;
    this.fly = launch(this.lv, this.from); this.prevY = this.fly.y;
    this.trail = [];
    this.sfx('leap');
  }

  onLifeLost() {
    this.deaths++;
    this.s.resetCombo();
    this.perch(this.from);
  }

  /** Landed on tree i's branch: scamper up to its launch branch (or into the nest). */
  land(i) {
    const s = this.s, f = this.fly, tr = this.trees[i];
    const x = Math.min(f.x, tr.tx - BODY + 2), y = f.x + BODY >= tr.tx ? Math.min(f.y, tr.land.y + 24) : tr.land.y - BODY;   // on the trunk: it climbs from there
    this.fly = null; this.from = i;
    this.sfx('land');
    for (let k = 0; k < 6; k++) this.leaves.push({ x, y: y + BODY, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 80, t: 0, r: Math.random() * 6 });
    if (i > this.best) {
      this.best = i;
      s.unlock('first');
      if (!tr.nest) s.award(20 * this.level, x - this.cam, y - 30, { chain: true, color: '#86efac' });
    }
    if (tr.nest) return this.reachNest(x, y);
    this.climb = { x0: x, y0: y, x1: tr.tx + TW + 22, y1: tr.launch.y - BODY, t: 0 };
    this.waiting = true;
  }

  reachNest(x, y) {
    const s = this.s;
    this.landed = { x, y };
    s.unlock('nest');
    if (this.fruit.length && this.fruit.every((q) => q.got)) s.unlock('acorns');
    if (this.level >= 3 && this.deaths === 0) s.unlock('flawless');
    s.award(150 * this.level, x - this.cam, y - 40, { chain: true, color: '#fde047', size: 22 });
    if (this.deaths === 0) s.award(50 * this.level, x - this.cam, y - 66, { chain: false, color: '#fef08a' });
    s.fx.burst(x - this.cam, y, { color: '#fde047', count: 36, speed: 240 });
    this.sfx('win');
    s.completeLevel();
  }

  pickFruit(f) {
    const s = this.s;
    for (const q of this.fruit) {
      if (q.got || Math.hypot(q.x - f.x, q.y - f.y) > BODY + 16) continue;
      q.got = true;
      s.award(25 * this.level, q.x - this.cam, q.y - 14, { chain: false, color: '#fde68a' });
      this.sfx('acorn', this.nuts = (this.nuts || 0) + 1);
      s.fx.burst(q.x - this.cam, q.y, { color: '#d97706', count: 8, speed: 90, life: 0.3 });
    }
  }

  bonk(f) {
    const s = this.s;
    this.knock = { t: 0 };
    f.vx = -70; f.vy = -90;
    this.sfx('bonk'); s.fx.shake(4, 0.2);
    s.fx.burst(f.x - this.cam, f.y, { color: '#a3e635', count: 14, speed: 140, life: 0.5 });
    s.fx.text(f.x - this.cam, f.y - 40, 'Bonk!', { color: '#fde68a', size: 22, life: 1 });
  }

  update(dt) {
    const s = this.s;
    this.t += dt;
    if (this.hintT > 0) this.hintT -= dt;
    for (const l of this.leaves) { l.t += dt; l.vy += 300 * dt; l.vx *= 1 - dt; l.x += l.vx * dt; l.y += l.vy * dt; }
    this.leaves = this.leaves.filter((l) => l.t < 1.6);
    if (this.climb) {
      const c = this.climb; c.t += dt;
      if (c.t >= CLIMB_T) { this.climb = null; }
      return;
    }
    const f = this.fly;
    if (!f) return;
    if (this.knock) {                                      // knocked: tumbling down, no control
      this.knock.t += dt;
      f.vy += 1200 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.y + BODY >= FLOOR) return this.fall(f);
      return;
    }
    if (this.latch && !this.held()) this.latch = false;      // the leap's press doesn't count as a dive
    const hold = !this.latch && this.held();
    if (hold && !this.dived) { this.dived = true; this.sfx('dive'); }
    if (!hold && this.dived) { this.dived = false; if (f.vx > 300) this.sfx('swoop'); }
    const py = f.y, inDraft = draftAt(this.lv, f.x) > 0;
    stepFly(this.lv, f, hold, dt);
    if (inDraft && !hold) {
      this.rise += Math.max(0, py - f.y);
      if (this.rise > 120) s.unlock('updraft');
      if (!this.drafting) { this.drafting = true; this.sfx('draft'); }
    } else { this.drafting = false; this.rise = 0; }
    this.trail.push({ x: f.x, y: f.y }); if (this.trail.length > 22) this.trail.shift();
    this.pickFruit(f);
    const e = meets(this.lv, f, py, this.from);
    if (e === 'land') return this.land(this.from + 1);
    if (e === 'bonk') return this.bonk(f);
    if (e === 'floor') return this.fall(f);
  }

  fall(f) {
    const s = this.s;
    this.sfx('thud');
    s.fx.burst(f.x - this.cam, FLOOR, { color: '#a16207', count: 18, speed: 150 });
    s.fx.text(f.x - this.cam, FLOOR - 60, 'Thud!', { color: '#fde68a', size: 22, life: 1 });
    this.fly = null; this.knock = null;
    return s.hurt();
  }

  idle(dt) { this.t += dt; }

  // ── Drawing ─────────────────────────────────────────────────
  pos() {
    if (this.fly) return { x: this.fly.x, y: this.fly.y };
    if (this.landed) return this.landed;
    if (this.climb) {
      const c = this.climb, k = clamp(c.t / CLIMB_T, 0, 1), tx = this.trees[this.from].tx;
      // across to the trunk, up it, out onto the launch branch
      if (k < 0.25) return { x: c.x0 + (tx - BODY - c.x0) * (k / 0.25), y: c.y0 };
      if (k < 0.8) return { x: tx + TW / 2, y: c.y0 + (c.y1 - c.y0) * ((k - 0.25) / 0.55) };
      return { x: tx + TW / 2 + (c.x1 - tx - TW / 2) * ((k - 0.8) / 0.2), y: c.y1 };
    }
    const tr = this.trees[this.from];
    return { x: tr.tx + TW + 22, y: tr.launch.y - BODY };
  }

  render(ctx) {
    const s = this.s, p = this.pos(), band = s.bands?.bottom || 0;
    const end = this.nestX + 160;
    const target = clamp(p.x - W * 0.34, -20, Math.max(0, end - W));
    const rdt = clamp(this.t - (this.lastDraw ?? this.t), 0, 0.1); this.lastDraw = this.t;
    this.cam += (target - this.cam) * (1 - Math.exp(-rdt * 7));
    const cam = this.cam;

    this.scenery.back(ctx, cam, this.t, rdt);
    // warm late-afternoon light: Canopy Glide's own tint
    ctx.fillStyle = 'rgba(251,191,36,.07)'; ctx.fillRect(0, 0, W, H + band);

    ctx.save(); ctx.translate(-cam, 0);
    this.drawDrafts(ctx);
    this.drawFloor(ctx, cam, band);
    for (const o of this.obs) if (o.x1 > cam - 40 && o.x0 < cam + W + 40) (o.kind === 'bough' ? this.drawBough : this.drawSnag).call(this, ctx, o);
    for (const tr of this.trees) if (tr.tx > cam - 200 && tr.tx < cam + W + 200) this.drawTree(ctx, tr);
    this.scenery.life(ctx, cam, this.t);
    for (const q of this.fruit) if (!q.got) this.drawAcorn(ctx, q.x, q.y);
    // the trail of a glide
    if (this.trail.length > 1) {
      ctx.strokeStyle = 'rgba(254,249,195,.35)'; ctx.lineWidth = 2; ctx.beginPath();
      this.trail.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.stroke();
    }
    for (const l of this.leaves) { ctx.fillStyle = `rgba(132,204,22,${1 - l.t / 1.6})`; ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.t * 5 + l.r); ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    this.drawSquirrel(ctx, p);
    ctx.restore();

    this.scenery.canopyBand(ctx, cam);
    this.scenery.frontLeaves(ctx, cam);

    // HUD: how far to the nest
    const t0 = this.trees[0].tx, frac = clamp((p.x - t0) / (this.nestX - t0 || 1), 0, 1);
    progressBar(ctx, 16, 14, W - 32, 16, frac, '#a3e635', `Tree ${this.from + 1} of ${this.trees.length}`);
    if (this.hintT > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(1, this.hintT);
      ctx.fillStyle = 'rgba(0,0,0,.5)'; roundRect(ctx, 40, H - 128, W - 80, 54, 27); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '700 17px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(this.fly ? 'HOLD to dive · LET GO to glide' : 'Tap to leap!', W / 2, H - 95);
      ctx.restore();
    }
  }

  drawFloor(ctx, cam, band) {
    const g = ctx.createLinearGradient(0, FLOOR - 10, 0, H + band);
    g.addColorStop(0, '#3f2d17'); g.addColorStop(1, '#1c140a');
    ctx.fillStyle = g; ctx.fillRect(cam - 10, FLOOR, W + 20, H + band - FLOOR);
    for (const f of this.ferns) {
      if (f.x < cam - 40 || f.x > cam + W + 40) continue;
      const sway = Math.sin(this.t * 1.3 + f.ph) * 3;
      ctx.strokeStyle = '#3f6212'; ctx.lineWidth = 3;
      for (const sd of [-1, 0, 1]) { ctx.beginPath(); ctx.moveTo(f.x, FLOOR + 4); ctx.quadraticCurveTo(f.x + sd * 10, FLOOR - f.h * 0.6, f.x + sd * 18 + sway, FLOOR - f.h); ctx.stroke(); }
    }
  }

  drawDrafts(ctx) {
    for (const d of this.drafts) {
      const w = d.x1 - d.x0, g = ctx.createLinearGradient(d.x0, 0, d.x1, 0);
      g.addColorStop(0, 'rgba(253,230,138,0)'); g.addColorStop(0.5, 'rgba(253,230,138,.13)'); g.addColorStop(1, 'rgba(253,230,138,0)');
      ctx.fillStyle = g; ctx.fillRect(d.x0, CEIL, w, FLOOR - CEIL);
      // rising specks and leaves
      for (let k = 0; k < 14; k++) {
        const y = FLOOR - ((this.t * (60 + (k % 4) * 25) + k * 53) % (FLOOR - CEIL)), x = d.x0 + w * ((k * 0.37) % 1) + Math.sin(this.t * 2 + k) * 6;
        ctx.fillStyle = k % 3 ? 'rgba(254,243,199,.55)' : 'rgba(190,242,100,.6)';
        ctx.beginPath(); ctx.ellipse(x, y, k % 3 ? 1.6 : 3.5, k % 3 ? 1.6 : 1.8, this.t + k, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  drawTree(ctx, tr) {
    const x = tr.tx;
    // trunk with bark
    const g = ctx.createLinearGradient(x, 0, x + TW, 0);
    g.addColorStop(0, '#5a3d20'); g.addColorStop(0.4, '#a0743f'); g.addColorStop(1, '#4a3119');
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x + TW, 0, 8, FLOOR + 6);               // its shadow, so it stands out from the far trees
    ctx.fillStyle = g; ctx.fillRect(x, 0, TW, FLOOR + 6);
    ctx.fillStyle = 'rgba(254,243,199,.18)'; ctx.fillRect(x + 4, 0, 3, FLOOR);                 // sunlit edge
    ctx.strokeStyle = 'rgba(20,12,6,.5)'; ctx.lineWidth = 1.5;
    for (let y = 40 + (x % 37); y < FLOOR; y += 46) { ctx.beginPath(); ctx.moveTo(x + 6, y); ctx.quadraticCurveTo(x + TW / 2, y + 10, x + TW - 5, y + 2); ctx.stroke(); }
    // moss and a few vines on the trunk
    ctx.fillStyle = 'rgba(101,163,13,.55)';
    for (let y = 100 + (x % 53); y < FLOOR - 40; y += 120) { ctx.beginPath(); ctx.ellipse(x + 8, y, 7, 16, 0, 0, Math.PI * 2); ctx.fill(); }
    // roots
    ctx.fillStyle = '#3b2a1a';
    ctx.beginPath(); ctx.moveTo(x - 20, FLOOR + 6); ctx.quadraticCurveTo(x, FLOOR - 20, x, FLOOR - 40); ctx.lineTo(x + TW, FLOOR - 40); ctx.quadraticCurveTo(x + TW, FLOOR - 20, x + TW + 20, FLOOR + 6); ctx.fill();
    if (tr.land) this.drawBranch(ctx, tr.land.x0, x + 4, tr.land.y, -1, tr.nest);
    if (tr.launch) this.drawBranch(ctx, x + TW - 4, x + TW + 46, tr.launch.y, 1, false);
  }

  /** A branch from x0 to x1 whose top is at y; dir = which way it grows from the trunk. */
  drawBranch(ctx, x0, x1, y, dir, nest) {
    ctx.fillStyle = '#7a5530';
    ctx.beginPath();
    ctx.moveTo(x0, y); ctx.lineTo(x1, y - (dir < 0 ? 4 : 0)); ctx.lineTo(x1, y + 12); ctx.quadraticCurveTo((x0 + x1) / 2, y + 12, x0, y + 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(Math.min(x0, x1), y, Math.abs(x1 - x0), 2);
    // a tuft of leaves at the tip
    const tip = dir < 0 ? x0 : x1;
    ctx.fillStyle = '#4d7c0f';
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(tip + dir * (k * 5 - 4), y - 6 + (k % 2) * 8, 10, 5, dir * (0.5 + k * 0.3), 0, Math.PI * 2); ctx.fill(); }
    if (nest) {
      const nx = (x0 + x1) / 2 + 6;
      ctx.fillStyle = '#7c5a2e'; ctx.beginPath(); ctx.ellipse(nx, y - 6, 32, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a07a42'; ctx.lineWidth = 2;
      for (let k = 0; k < 7; k++) { ctx.beginPath(); ctx.moveTo(nx - 30 + k * 9, y - 14); ctx.lineTo(nx - 24 + k * 9, y + 2); ctx.stroke(); }
      ctx.fillStyle = '#3b2a1a'; ctx.beginPath(); ctx.ellipse(nx, y - 14, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
      // a little sign of home: a flower
      ctx.fillStyle = '#f472b6'; for (let p = 0; p < 5; p++) { const a = p * 1.256; ctx.beginPath(); ctx.ellipse(nx + 24 + Math.cos(a) * 4, y - 22 + Math.sin(a) * 4, 4, 2.6, a, 0, Math.PI * 2); ctx.fill(); }
    }
  }

  drawBough(ctx, o) {
    const cx = (o.x0 + o.x1) / 2;
    ctx.fillStyle = '#4a3420'; ctx.fillRect(cx - 7, o.y0, 14, o.y1 - o.y0 - 18);
    ctx.strokeStyle = '#3f6212'; ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) { const vx = o.x0 + 6 + k * (o.x1 - o.x0 - 12) / 2; ctx.beginPath(); ctx.moveTo(vx, o.y0 + 20); ctx.quadraticCurveTo(vx + Math.sin(this.t + k) * 4, (o.y0 + o.y1) / 2, vx, o.y1 - 6); ctx.stroke(); }
    ctx.fillStyle = '#365314';
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(o.x0 + (o.x1 - o.x0) * (k / 4), o.y1 - 12 + (k % 2) * 6, 13, 9, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#4d7c0f';
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(o.x0 + 6 + (o.x1 - o.x0 - 12) * (k / 3), o.y1 - 16, 10, 7, 0, 0, Math.PI * 2); ctx.fill(); }
  }

  drawSnag(ctx, o) {
    const w = o.x1 - o.x0;
    ctx.fillStyle = '#44352a';
    ctx.beginPath(); ctx.moveTo(o.x0, FLOOR + 6); ctx.lineTo(o.x0 + w * 0.15, o.y0 + 14); ctx.lineTo(o.x0 + w * 0.35, o.y0); ctx.lineTo(o.x0 + w * 0.55, o.y0 + 10); ctx.lineTo(o.x0 + w * 0.8, o.y0 + 2); ctx.lineTo(o.x1, FLOOR + 6); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.3)'; ctx.lineWidth = 1.5;
    for (let y = o.y0 + 30; y < FLOOR; y += 34) { ctx.beginPath(); ctx.moveTo(o.x0 + 6, y); ctx.lineTo(o.x1 - 6, y + 6); ctx.stroke(); }
    // brambles with thorns at the top
    ctx.strokeStyle = '#7f1d1d'; ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(o.x0 + w * (0.25 + k * 0.25), o.y0 + 8, 8, Math.PI, Math.PI * 2.2); ctx.stroke(); }
  }

  drawAcorn(ctx, x, y) {
    const bob = Math.sin(this.t * 3 + x) * 2;
    ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.ellipse(x, y + 3 + bob, 6, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.ellipse(x, y - 3 + bob, 7.5, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 6 + bob); ctx.lineTo(x + 2, y - 10 + bob); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.arc(x - 2, y + 1 + bob, 1.5, 0, Math.PI * 2); ctx.fill();
  }

  /** The flying squirrel: sitting, scampering, gliding (skin spread), diving (tucked) or tumbling. */
  drawSquirrel(ctx, p) {
    const gold = this.s.gold, f = this.fly;
    const fur = gold ? '#f59e0b' : '#a16207', dark = gold ? '#b45309' : '#713f12', belly = gold ? '#fde68a' : '#fde7c4', skin = gold ? 'rgba(251,191,36,.85)' : 'rgba(180,120,60,.85)';
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1.35, 1.35);
    if (f && !this.knock) {
      const hold = !this.latch && this.held();
      const ang = Math.atan2(f.vy, f.vx);
      ctx.rotate(ang * 0.8);
      const spread = hold ? 0.25 : 1;
      this.sp = (this.sp ?? 1) + (spread - (this.sp ?? 1)) * 0.25;
      const k = this.sp;
      // the gliding skin between front and back legs
      ctx.fillStyle = skin;
      ctx.beginPath(); ctx.moveTo(14, -4); ctx.quadraticCurveTo(4, -10 - 16 * k, -12, -6 - 8 * k); ctx.lineTo(-12, 6 + 8 * k); ctx.quadraticCurveTo(4, 10 + 16 * k, 14, 4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 2;
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(10, sd * 3); ctx.lineTo(16, sd * (6 + 12 * k)); ctx.moveTo(-8, sd * 3); ctx.lineTo(-14, sd * (6 + 10 * k)); ctx.stroke(); }
      // the flat fluffy tail streaming behind
      ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(-24, 0, 14, 6 - 2 * (1 - k), Math.sin(this.t * 8) * 0.1, 0, Math.PI * 2); ctx.fill();
      // body, head, eyes
      ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(0, 0, 13, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = belly; ctx.beginPath(); ctx.ellipse(1, 2, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = fur; ctx.beginPath(); ctx.arc(14, -1, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(12, -7, 2.5, 4, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(17, -3, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(18, -4, 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f2a14'; ctx.beginPath(); ctx.arc(21, 0, 1.4, 0, Math.PI * 2); ctx.fill();
    } else {
      if (this.knock) ctx.rotate(this.knock.t * 12);
      // sitting up on a branch (or scampering), tail curled up behind
      const hop = this.climb ? Math.abs(Math.sin(this.t * 18)) * 3 : 0;
      ctx.translate(0, -hop - 4);
      ctx.fillStyle = fur; ctx.beginPath(); ctx.ellipse(-10, -10, 7, 14, -0.4, 0, Math.PI * 2); ctx.fill();   // tail
      ctx.beginPath(); ctx.ellipse(0, 2, 9, 11, 0, 0, Math.PI * 2); ctx.fill();                               // body
      ctx.fillStyle = belly; ctx.beginPath(); ctx.ellipse(3, 4, 5, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = fur; ctx.beginPath(); ctx.arc(4, -10, 7, 0, Math.PI * 2); ctx.fill();                   // head
      ctx.beginPath(); ctx.ellipse(1, -17, 2.5, 4, -0.3, 0, Math.PI * 2); ctx.fill();
      const blink = (this.t % 3.3) < 0.12;
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(7, -11, 2.8, blink ? 0.6 : 2.8, 0, 0, Math.PI * 2); ctx.fill();
      if (!blink) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(8, -12, 0.9, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#3f2a14'; ctx.beginPath(); ctx.arc(11, -8, 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(5, 11, 4, 2, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}
