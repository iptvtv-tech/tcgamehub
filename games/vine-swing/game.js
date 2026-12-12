// ─────────────────────────────────────────────────────────────
//  VINE SWING — Zone 7 (Emerald Wilds), slot 37.
//
//  One button, held. The gibbon hangs on a vine and swings (pumping itself up);
//  let go to fly, hold again to catch the next vine the flight crosses. Swing
//  from vine to vine across the canopy and land on the treehouse deck. Falling
//  into the river costs a life (you start again on the last vine you held).
//  Fruit hangs on the good lines between vines.
//
//  Gameplay randomness comes only from s.rng (Daily Challenge). Rules and level
//  generation live in world.js, shared with check.mjs and bench.mjs.
// ─────────────────────────────────────────────────────────────
import { runGame, progressBar, clamp } from '../../assets/js/engine.js';
import {
  W, H, CANOPY, RIVER, BODY, DECK_W,
  stepSwing, swingPos, release, stepFlight, catchable, grab, onDeck, hitTree, makeLevel,
} from './world.js';

// Original music: a swaying Mixolydian loop high in the canopy (assets/js/audio.js 'canopy').
const MUSIC = { bpm: 112, style: 'canopy', lead: 'triangle', arp: [0, 2, 1, 2, 0, 3, 2, 1], oct: [12, 12, 12, 24, 12, 12, 24, 12], bass: 'half' };

runGame({
  id: 'vine-swing',
  width: W, height: H,
  lives: 3,
  comboWindow: 0,            // the chain breaks only on a fall (handled here)
  comboStep: 2,              // every two vines caught in a row raise the multiplier
  maxMultiplier: 5,
  bonusTime: 20,
  music: MUSIC,

  levelInfo: (level, bonus) => bonus
    ? '★ FRUIT SWING! No river: swing as far as you can and grab all the fruit.'
    : level === 1 ? 'Hold to hang on. Let go to fly, then hold again to catch the next vine.'
    : level === 2 ? 'Let go on the way up for the longest flights.'
    : level === 3 ? 'Fruit hangs on the best lines between the vines.'
    : 'Further apart, and higher up. Watch your timing.',

  create: (shell) => new VineSwing(shell),
});

class VineSwing {
  constructor(s) {
    this.s = s; this.t = 0;
    // background trees and leaves, drawn once per session (cosmetic → Math.random is fine)
    this.trees = Array.from({ length: 40 }, (_, i) => ({ x: i * 140 - 100 + Math.random() * 90, w: 18 + Math.random() * 26, z: 0.3 + Math.random() * 0.35, hue: 110 + Math.random() * 40 }));
    this.leaves = Array.from({ length: 75 }, () => ({ x: Math.random() * 6400 - 200, y: Math.random() * 60, r: 10 + Math.random() * 18, hue: 100 + Math.random() * 50 }));
    this.startLevel(1, false);
  }

  startLevel(level, bonus) {
    this.level = level; this.bonus = bonus;
    const L = makeLevel(level, this.s.rng, bonus);
    this.vines = L.vines; this.goal = L.goal; this.fruit = L.fruit;
    this.best = 0;               // furthest vine reached this level
    this.deaths = 0;
    this.fly = null; this.trail = [];
    this.cam = 0;
    this.hintT = level === 1 ? 8 : 0;
    this.hang(this.vines[0]);
  }

  /** Hang still on vine v, holding on by itself until the player first presses (a level start or after a fall). */
  hang(v) {
    this.swing = { vine: v, r: v.L, th: 0, om: 0 };
    this.fly = null; this.trail = [];
    this.ready = true;
    this.lastVine = v;
  }

  holding() {
    const i = this.s.input;
    return this.ready || i.isDown('action') || i.pointer.down;
  }

  onAction(a) {
    if (a === 'action' || a === 'press') { this.ready = false; this.hintT = Math.min(this.hintT, 3); }
  }

  onLifeLost() {
    this.deaths++;
    this.s.resetCombo();
    this.hang(this.lastVine);
  }

  letGo() {
    const s = this.s;
    this.fly = release(this.swing);
    this.swing = null;
    s.sound.play('flap', 1);
  }

  caught(v) {
    const s = this.s, f = this.fly;
    this.swing = grab(v, f);
    this.fly = null; this.trail = [];
    this.lastVine = v;
    s.sound.play('bounce', 1);
    if (v.i > this.best) {
      if (v.i > this.best + 1 && !this.bonus) s.unlock('skip');
      this.best = v.i;
      const p = swingPos(this.swing);
      s.award(20 * this.level, p.x, p.y - 22, { chain: true, color: '#86efac' });
      s.unlock('first');
    }
  }

  reachDeck() {
    const s = this.s, f = this.fly;
    this.fly = null; this.landed = { x: f.x, y: this.goal.y };
    s.unlock('treehouse');
    if (!this.bonus && this.fruit.length && this.fruit.every((x) => x.got)) s.unlock('basket');
    if (!this.bonus && this.level >= 3 && this.deaths === 0) s.unlock('flawless');
    s.award(150 * this.level, f.x, this.goal.y - 30, { chain: true, color: '#fde047', size: 22 });
    if (!this.bonus && this.deaths === 0) s.award(50 * this.level, f.x, this.goal.y - 56, { chain: false, color: '#fef08a' });
    s.sound.play('powerup');
    s.fx.burst(f.x, this.goal.y, { color: '#fde047', count: 36, speed: 240 });
    s.completeLevel();
  }

  update(dt) {
    const s = this.s;
    this.t += dt;
    if (this.hintT > 0) this.hintT -= dt;

    if (this.swing) {
      // the vine holds itself after a start or a fall until the button is seen down (pressed now,
      // or still held from before), then letting go flies
      if (this.ready && (s.input.isDown('action') || s.input.pointer.down)) this.ready = false;
      stepSwing(this.swing, dt);
      if (!this.holding()) this.letGo();
      return;
    }
    const f = this.fly;
    if (!f) return;
    const py = f.y;
    stepFlight(f, dt);
    this.trail.push({ x: f.x, y: f.y }); if (this.trail.length > 18) this.trail.shift();
    for (const fr of this.fruit) {
      if (!fr.got && Math.hypot(fr.x - f.x, fr.y - f.y) < BODY + 12) {
        fr.got = true;
        s.award(10 * this.level, fr.x, fr.y - 14, { chain: false, color: '#fde68a' });
        s.sound.play('gem', 1);
        s.fx.burst(fr.x, fr.y, { color: '#facc15', count: 8, speed: 90, life: 0.3 });
      }
    }
    if (onDeck(this.goal, f, py)) return this.reachDeck();
    if (hitTree(this.goal, f)) s.sound.play('hit', 0.5);
    if (this.holding()) { const v = catchable(this.vines, f); if (v) return this.caught(v); }
    if (f.y > RIVER) {
      s.fx.burst(f.x, RIVER, { color: '#7dd3fc', count: 18, speed: 160 });
      if (this.bonus) { s.sound.play('bounce', 0.5); return this.hang(this.lastVine); }
      s.sound.play('hit');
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
    this.cam += (target - this.cam) * 0.14;
    const cam = this.cam;

    // sky through the canopy
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    if (this.bonus) { sky.addColorStop(0, '#3b2a05'); sky.addColorStop(0.6, '#14532d'); sky.addColorStop(1, '#052e16'); }
    else { sky.addColorStop(0, '#0f3d2a'); sky.addColorStop(0.55, '#166534'); sky.addColorStop(1, '#052e16'); }
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // light shafts
    ctx.fillStyle = 'rgba(254,249,195,.05)';
    for (let i = 0; i < 4; i++) {
      const x = ((i * 190 - cam * 0.15) % (W + 200) + W + 200) % (W + 200) - 100;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 60, 0); ctx.lineTo(x + 180, H); ctx.lineTo(x + 90, H); ctx.closePath(); ctx.fill();
    }
    // far trunks (parallax)
    for (const tr of this.trees) {
      const x = tr.x - cam * tr.z;
      if (x < -60 || x > W + 60) continue;
      ctx.fillStyle = `hsla(${tr.hue}, 35%, ${12 + tr.z * 14}%, 1)`;
      ctx.fillRect(x, 0, tr.w * tr.z * 1.6, H);
    }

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

    // treehouse
    this.drawTreehouse(ctx);

    // vines
    for (const v of this.vines) {
      const held = this.swing && this.swing.vine === v;
      let ex = v.x, ey = v.y + v.L;
      if (held) { const p = swingPos(this.swing); ex = p.x; ey = p.y; }
      else { ex = v.x + Math.sin(this.t * 1.3 + v.i) * 4; }
      const mx = (v.x + ex) / 2 + (held ? 0 : Math.sin(this.t + v.i) * 5), my = (v.y + ey) / 2;
      ctx.strokeStyle = v.i <= this.best ? '#65a30d' : '#4d7c0f'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(v.x, v.y); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
      // leaves along it
      ctx.fillStyle = '#84cc16';
      for (let k = 1; k < 5; k++) {
        const q = k / 5, lx = (1 - q) * (1 - q) * v.x + 2 * (1 - q) * q * mx + q * q * ex, ly = (1 - q) * (1 - q) * v.y + 2 * (1 - q) * q * my + q * q * ey;
        ctx.beginPath(); ctx.ellipse(lx + (k % 2 ? 5 : -5), ly, 6, 3, k % 2 ? 0.6 : -0.6, 0, Math.PI * 2); ctx.fill();
      }
      if (!held) { ctx.fillStyle = '#a3e635'; ctx.beginPath(); ctx.arc(ex, ey, 5, 0, Math.PI * 2); ctx.fill(); }
    }

    // canopy branch line
    ctx.fillStyle = '#3f2a14'; ctx.fillRect(cam, CANOPY - 16, W, 10);
    for (const lf of this.leaves) {
      const x = lf.x;
      if (x < cam - 30 || x > cam + W + 30) continue;
      ctx.fillStyle = `hsl(${lf.hue}, 55%, 28%)`;
      ctx.beginPath(); ctx.arc(x, lf.y, lf.r, 0, Math.PI * 2); ctx.fill();
    }

    // fruit
    for (const fr of this.fruit) {
      if (fr.got) continue;
      const bob = Math.sin(this.t * 3 + fr.x) * 2;
      this.drawFruit(ctx, fr.x, fr.y + bob);
    }

    // flight trail
    for (let i = 0; i < this.trail.length; i++) {
      const tr = this.trail[i];
      ctx.globalAlpha = (i / this.trail.length) * 0.35;
      ctx.fillStyle = s.gold ? '#fbbf24' : '#fef3c7';
      ctx.beginPath(); ctx.arc(tr.x, tr.y, 3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    this.drawGibbon(ctx, g, s.gold);
    ctx.restore();

    // HUD
    const n = this.vines.length;
    const got = this.fruit.filter((x) => x.got).length;
    progressBar(ctx, 16, 14, W - 32, 16, clamp((g.x - this.vines[0].x) / (this.goal.x0 - this.vines[0].x || 1), 0, 1), '#a3e635',
      this.bonus ? `Fruit ${got}` : `Vine ${this.best + 1}/${n}  ·  Fruit ${got}/${this.fruit.length}`);
    if (this.hintT > 0) {
      ctx.fillStyle = 'rgba(236,253,245,.9)'; ctx.font = '600 15px system-ui'; ctx.textAlign = 'center';
      const line = this.ready
        ? (s.coarse ? 'Touch and hold to hang on' : 'Hold SPACE (or the mouse) to hang on')
        : (s.coarse ? 'Lift to let go · touch again to catch' : 'Let go to fly · hold again to catch');
      ctx.fillText(line, W / 2, H - 22);
    }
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
    const hx = x0 + DECK_W * 0.45, hw = 74;
    ctx.fillStyle = '#a16207'; ctx.fillRect(hx, y - 58, hw, 58);
    ctx.fillStyle = '#422006'; ctx.fillRect(hx + 26, y - 34, 22, 34);
    ctx.fillStyle = '#65a30d';
    ctx.beginPath(); ctx.moveTo(hx - 12, y - 56); ctx.lineTo(hx + hw / 2, y - 96); ctx.lineTo(hx + hw + 12, y - 56); ctx.closePath(); ctx.fill();
    // flag
    ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx + hw / 2, y - 96); ctx.lineTo(hx + hw / 2, y - 130); ctx.stroke();
    ctx.fillStyle = '#facc15';
    const wv = Math.sin(this.t * 4) * 3;
    ctx.beginPath(); ctx.moveTo(hx + hw / 2, y - 130); ctx.lineTo(hx + hw / 2 + 26, y - 123 + wv); ctx.lineTo(hx + hw / 2, y - 114); ctx.closePath(); ctx.fill();
  }

  drawFruit(ctx, x, y) {
    ctx.fillStyle = '#facc15';
    ctx.beginPath(); ctx.ellipse(x, y, 9, 4.5, -0.5, 0.2, Math.PI - 0.2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 3, y - 2, 9, 4.5, -0.9, 0.2, Math.PI - 0.2); ctx.fill();
    ctx.fillStyle = '#713f12'; ctx.fillRect(x - 1, y - 9, 3, 4);
  }

  /** The gibbon: long arms up to the vine while swinging, spread while flying. */
  drawGibbon(ctx, p, gold) {
    const fur = gold ? '#fbbf24' : '#78350f', face = gold ? '#fef3c7' : '#d6a77a', dark = gold ? '#b45309' : '#451a03';
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1.45, 1.45);
    let ang = 0;
    if (this.swing) ang = -this.swing.th;
    else if (this.fly) ang = clamp(this.fly.vx * 0.0012, -0.6, 0.6) + clamp(this.fly.vy * 0.0008, -0.4, 0.4);
    ctx.rotate(ang);
    // arms
    ctx.strokeStyle = fur; ctx.lineWidth = 4; ctx.lineCap = 'round';
    if (this.swing) {
      ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(-2, -16); ctx.moveTo(4, -4); ctx.lineTo(2, -16); ctx.stroke();
    } else {
      const k = Math.sin(this.t * 10) * 3;
      ctx.beginPath(); ctx.moveTo(-5, -3); ctx.lineTo(-17, -10 + k); ctx.moveTo(5, -3); ctx.lineTo(17, -10 - k); ctx.stroke();
    }
    // legs
    ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(-7, 17); ctx.moveTo(4, 8); ctx.lineTo(7, 17); ctx.stroke();
    // body and head
    ctx.fillStyle = fur;
    ctx.beginPath(); ctx.ellipse(0, 3, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -8, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = face;
    ctx.beginPath(); ctx.ellipse(0, -7, 5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-3, -9, 2, 2); ctx.fillRect(1.5, -9, 2, 2);
    ctx.fillRect(-1.5, -5, 3, 1.2);
    if (gold) { ctx.strokeStyle = 'rgba(254,240,138,.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, -2, 15, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
  }
}
