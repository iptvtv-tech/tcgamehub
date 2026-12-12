// ─────────────────────────────────────────────────────────────
//  LILY HOP — game 38 (Zone 7 · Emerald Wilds): a frog-hop puzzle.
//  Hop up, down, left or right to the nearest lily pad in that line. The pad you leave sinks. Use
//  every pad once and finish on the golden lotus. UNDO and RESTART are free; nothing costs a life.
//  Rules, solver and ponds: pond.js. Difficulty yardstick: measure.mjs.
// ─────────────────────────────────────────────────────────────
import { runGame, roundRect, clamp } from '../../assets/js/engine.js';
import { makePond, hop, target, moves, won, startState, popcount, DIR_NAMES, DIRS } from './pond.js';

const W = 480, H = 720;
const ID = 'lily-hop';
const TOP = 64, PAD_H = 96, EDGE = 26;
const HOP_T = 0.26;                   // s a hop takes to show
const MUSIC = { bpm: 92, style: 'pond', lead: 'sine', kit: 'jungle', arp: [0, 2, 1, 2, 3, 2, 1, 2], oct: [12, 12, 12, 12, 12, 24, 12, 12], hook: [4, null, 3, null, 5, 4, 3, null] };

/** Lily Hop's own sounds (S = the shell's sound). */
const SFX = {
  hop: (S) => S.tone({ freq: 260, to: 620, dur: 0.14, type: 'sine', vol: 0.14, attack: 0.004 }),
  land: (S) => { S.tone({ freq: 190, to: 120, dur: 0.1, type: 'sine', vol: 0.2, attack: 0.002 }); S.noise({ dur: 0.12, vol: 0.08, freq: 900, type: 'lowpass' }); },
  sink: (S) => { S.tone({ freq: 420, to: 110, dur: 0.35, type: 'sine', vol: 0.09, delay: 0.05 }); for (let i = 0; i < 3; i++) S.tone({ freq: 700 + i * 160, to: 900 + i * 160, dur: 0.05, type: 'sine', vol: 0.04, delay: 0.15 + i * 0.08 }); },
  croak: (S) => { for (let i = 0; i < 2; i++) S.tone({ freq: 130, to: 95, dur: 0.12, type: 'square', vol: 0.05, delay: i * 0.17 }); },
  nope: (S) => S.tone({ freq: 160, to: 140, dur: 0.08, type: 'triangle', vol: 0.12 }),
  undo: (S) => S.noise({ dur: 0.18, vol: 0.08, freq: 600, to: 2400, type: 'bandpass' }),
  stuck: (S) => { S.tone({ freq: 330, dur: 0.16, type: 'triangle', vol: 0.1 }); S.tone({ freq: 247, dur: 0.24, type: 'triangle', vol: 0.1, delay: 0.17 }); },
  lotus: (S) => {
    [0, 2, 4, 7, 9, 12, 16, 19].forEach((d, i) => { S.tone({ freq: S.note(67 + d), dur: 0.3, type: 'sine', vol: 0.13, delay: i * 0.07, attack: 0.001 }); S.tone({ freq: S.note(67 + d) * 4, dur: 0.06, type: 'sine', vol: 0.03, delay: i * 0.07 }); });
    SFX.croak(S);
  },
};

runGame({
  id: ID,
  width: W, height: H,
  lives: 3,
  extend: { maxH: 900, topShare: 0 },
  bonusLevels: [],
  comboWindow: 0,
  music: MUSIC,
  levelName: 'Pond',
  levelTitle: (level) => `Pond ${level}`,
  clearText: 'LOTUS!',
  levelInfo: (level) => level === 1 ? 'Hop to the nearest pad in a line. The pad you leave sinks. Use every pad, and finish on the golden lotus.'
    : level === 2 ? 'Tap a glowing pad (or use the arrow keys) to hop to it.'
    : level === 3 ? 'Plan ahead: a pad left behind is a pad you can’t reach. UNDO and RESTART are free.'
    : level <= 9 ? 'A bigger pond. Leave the lotus for last.'
    : 'Every pad, once, and the lotus last.',
  titleHint: 'Hop from pad to pad. Each pad sinks when you leave it, so use them all and end on the golden lotus. UNDO and RESTART are free.',
  create: (shell) => new LilyHop(shell),
});

class LilyHop {
  constructor(s) {
    this.s = s; this.t = 0; this.touchSeen = false;
    this.ripples = []; this.bubbles = [];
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
    this.undos = 0; this.restarts = 0; this.hops = 0;
    this.done = false; this.doneT = 0; this.cleared = false; this.stuckShown = false;
    this.sinking = [];              // pads sinking now: { i, t }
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
  center(i) { const p = this.B.pads[i], T = this.tile; return { x: this.ox + (p.x + 0.5) * T, y: this.oy + (p.y + 0.5) * T }; }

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
    const from = this.state.f;
    this.history.push(this.state);
    this.state = n; this.hops++;
    this.anim = { from, to: n.f, d, t: 0 };
    this.sinking.push({ i: from, t: 0 });
    this.stuckShown = false;
    this.sfx('hop');
  }
  undo() {
    if (this.done || !this.history.length) return;
    if (this.anim) this.finishHop();
    const was = this.state.f;
    this.state = this.history.pop();
    this.sinking = this.sinking.filter((q) => q.i !== this.state.f);
    this.undos++; this.stuckShown = false;
    this.sfx('undo');
    this.ripple(this.center(was), '#a7f3d0');
  }
  restart() {
    if (this.done || !this.history.length) return;
    this.anim = null; this.queue = [];
    this.state = startState(this.B); this.history = []; this.sinking = [];
    this.restarts++; this.stuckShown = false;
    this.sfx('undo');
  }
  finishHop() {
    const a = this.anim; this.anim = null;
    const c = this.center(a.to), s = this.s;
    this.ripple(c, '#d1fae5');
    this.sfx('land');
    s.award(10 * this.level, c.x, c.y - 30, { color: '#bbf7d0' });
    if (won(this.B, this.state)) {
      this.done = true; this.doneT = 0;
      s.award(100 * this.level, W / 2, this.oy - 6, { color: '#fde047', size: 24 });
      if (!this.undos && !this.restarts) {
        s.award(50 * this.level, W / 2, this.oy + 22, { color: '#fef08a' });
        if (this.level >= 3) s.unlock('clean');
      }
      s.unlock('first');
      if (this.level >= 10) s.unlock('pond10');
      if (this.B.pads.length >= 20) s.unlock('pads20');
      s.fx.burst(c.x, c.y, { color: '#fde047', count: 40, speed: 220 });
      this.sfx('lotus');
    }
  }
  ripple(c, col) { this.ripples.push({ x: c.x, y: c.y, t: 0, col }); }

  update(dt) {
    this.t += dt;
    if (this.nudge && (this.nudge.t -= dt) <= 0) this.nudge = null;
    for (const r of this.ripples) r.t += dt;
    this.ripples = this.ripples.filter((r) => r.t < 1.2);
    for (const q of this.sinking) {
      const before = q.t; q.t += dt;
      if (before < 0.12 && q.t >= 0.12) { this.sfx('sink'); for (let k = 0; k < 4; k++) this.bubbles.push({ ...this.center(q.i), dx: (Math.random() - 0.5) * 30, t: -k * 0.12 }); }
    }
    for (const b of this.bubbles) b.t += dt;
    this.bubbles = this.bubbles.filter((b) => b.t < 0.8);
    if (this.anim) {
      this.anim.t += dt;
      if (this.anim.t >= HOP_T) { this.finishHop(); const d = this.queue.shift(); if (d) this.try(d); }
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
    const can = this.done || this.anim ? [] : DIR_NAMES.map((d) => target(B, this.state, d)).filter((i) => i >= 0);
    const fc = this.center(this.state.f);
    for (const i of can) {
      const c = this.center(i), a = 0.35 + 0.25 * Math.sin(t * 5);
      ctx.strokeStyle = `rgba(253,224,71,${a * 0.5})`; ctx.lineWidth = 3; ctx.setLineDash([6, 8]);
      ctx.beginPath(); ctx.moveTo(fc.x, fc.y); ctx.lineTo(c.x, c.y); ctx.stroke(); ctx.setLineDash([]);
    }
    // the pads
    for (let i = 0; i < B.pads.length; i++) {
      const sunk = this.isSunk(i), sk = this.sinking.find((q) => q.i === i);
      if (sunk && (!sk || sk.t > 0.6)) { this.drawSunkMark(ctx, i); continue; }
      const k = sk ? Math.max(0, 1 - sk.t / 0.6) : 1;
      this.drawPad(ctx, i, k, can.includes(i));
    }
    for (const b of this.bubbles) {
      if (b.t < 0) continue;
      ctx.strokeStyle = `rgba(204,251,241,${0.7 * (1 - b.t / 0.8)})`; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(b.x + b.dx * b.t, b.y - b.t * 14, 3 + b.t * 4, 0, Math.PI * 2); ctx.stroke();
    }
    // fireflies over the water
    for (const f of this.flies) {
      const x = f.x + Math.sin(t * 0.6 + f.ph) * 30, y = f.y + Math.cos(t * 0.5 + f.ph) * 20;
      ctx.fillStyle = `rgba(217,249,157,${0.3 + 0.3 * Math.sin(t * 3 + f.ph)})`;
      ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
    }
    this.drawFrog(ctx);
    this.drawHud(ctx, bottom);
  }
  isSunk(i) { return Math.floor(this.state.sunk / 2 ** i) % 2 === 1; }

  drawSunkMark(ctx, i) {
    const c = this.center(i), T = this.tile;
    ctx.strokeStyle = 'rgba(167,243,208,.12)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(c.x, c.y, T * 0.3, T * 0.17, 0, 0, Math.PI * 2); ctx.stroke();
  }

  drawPad(ctx, i, k, glow) {
    const c = this.center(i), T = this.tile, r = T * 0.42 * (0.4 + 0.6 * k), look = this.padLook[i], lotus = i === this.B.lotus;
    const bob = Math.sin(this.t * 1.5 + i) * 1.2;
    ctx.save(); ctx.translate(c.x, c.y + bob); ctx.globalAlpha = 0.3 + 0.7 * k;
    if (glow) { ctx.fillStyle = `rgba(253,224,71,${0.18 + 0.12 * Math.sin(this.t * 5)})`; ctx.beginPath(); ctx.arc(0, 0, r + 8, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(3, 4, r, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
    const pg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, 2, 0, 0, r);
    pg.addColorStop(0, lotus ? '#bef264' : '#86efac'); pg.addColorStop(1, lotus ? '#4d7c0f' : '#15803d');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, look.rot + 0.35, look.rot - 0.35 + Math.PI * 2); ctx.closePath(); ctx.fill();   // the notch
    ctx.strokeStyle = 'rgba(20,83,45,.5)'; ctx.lineWidth = 1.2;
    for (let v = 0; v < 7; v++) { const a = look.rot + 0.6 + v * 0.8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); ctx.stroke(); }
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
    } else if (look.flower) {
      ctx.fillStyle = '#fbcfe8'; for (let p = 0; p < 5; p++) { const a = p * 1.256; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 4 - r * 0.3, Math.sin(a) * 4 + r * 0.2, 4, 2.5, a, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(-r * 0.3, r * 0.2, 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  drawFrog(ctx) {
    const T = this.tile, a = this.anim;
    let c = this.center(this.state.f), lift = 0, d = a ? a.d : this.face || 'up';
    if (a) {
      const k = clamp(a.t / HOP_T, 0, 1), p = this.center(a.from), q = this.center(a.to);
      c = { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k };
      lift = Math.sin(k * Math.PI);
      this.face = a.d;
    }
    if (this.nudge) { const [dx, dy] = DIRS[this.nudge.d]; c = { x: c.x + dx * 4, y: c.y + dy * 4 }; }
    const S = T / 70 * (1 + lift * 0.35), gold = this.s.gold;
    const ang = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[d];
    // shadow on the water while in the air
    ctx.fillStyle = `rgba(0,0,0,${0.25 - lift * 0.1})`; ctx.beginPath(); ctx.ellipse(c.x + 3, c.y + 6 + lift * 10, 20 * S, 15 * S, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(c.x, c.y - lift * 14); ctx.rotate(ang); ctx.scale(S, S);
    const body = gold ? '#f59e0b' : '#22c55e', dark = gold ? '#b45309' : '#15803d', belly = gold ? '#fde68a' : '#bbf7d0';
    // legs: tucked in on a pad, kicked out behind in the air
    ctx.fillStyle = dark;
    const kick = lift * 14;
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
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sd * 9, -19, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(sd * 9, -20.5, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sd * 9 + 1, -21.5, 0.9, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = dark; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -11, 6, 0.2 * Math.PI, 0.8 * Math.PI, true); ctx.stroke();   // a smile (seen from above, at the front)
    ctx.restore();
  }

  drawHud(ctx, bottom) {
    const left = this.B.pads.length - 1 - popcount(this.state.sunk);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; roundRect(ctx, 14, 12, W - 28, 40, 20); ctx.fill();
    ctx.fillStyle = '#ecfdf5'; ctx.font = '700 17px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(this.done ? 'The lotus! 🪷' : `Pads left: ${left}   ·   Hops: ${this.hops}`, W / 2, 38);
    if (this.stuckShown && !this.done) {
      ctx.fillStyle = 'rgba(0,0,0,.55)'; roundRect(ctx, 60, this.padY - 52, W - 120, 38, 19); ctx.fill();
      ctx.fillStyle = '#fde68a'; ctx.font = '700 15px system-ui';
      ctx.fillText(this.state.f === this.B.lotus ? 'On the lotus too soon! Undo or Restart' : 'No hops left! Undo or Restart', W / 2, this.padY - 27);
    }
    for (const [k, b] of Object.entries(this.btn)) {
      const off = !this.history.length || this.done;
      ctx.fillStyle = off ? 'rgba(255,255,255,.08)' : k === 'undo' ? '#0f766e' : '#7c2d12';
      roundRect(ctx, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 16); ctx.fill();
      ctx.fillStyle = off ? 'rgba(255,255,255,.35)' : '#fff'; ctx.font = '700 18px system-ui';
      ctx.fillText(k === 'undo' ? '↶ UNDO' : '⟲ RESTART', b.x, b.y + 6);
    }
  }
}
