// Canopy Glide — the world around the glide: high in the treetops at golden hour (looks only: nothing
// here touches play, so Math.random is fine).
//
// Layers, back to front, each a pre-drawn strip that repeats sideways with its own parallax:
//   the sunset sky and the low sun → far blue mountains → a misty valley with a river glinting →
//   rolling hills of forest → a sea of tree crowns far below → (the emergent trees, the squirrel:
//   game.js) → the crowns right under you (the "floor") and leaves in front.
// Plus the living bits drawn every frame: drifting clouds, sunbeams, a flock of birds now and then,
// and moths and fireflies that come out as the levels go on and the sun goes down.
import { W, H, FLOOR } from './world.js';

const TILE = 960;
const rnd = (a, b) => a + Math.random() * (b - a);

function strip(h, draw) {
  const c = document.createElement('canvas');
  c.width = TILE; c.height = h;
  const g = c.getContext('2d');
  for (const off of [0, -TILE]) { g.save(); g.translate(off, 0); draw(g, off); g.restore(); }
  return c;
}

/** A tree crown: a cluster of round leafy lumps with a lit top. */
function crown(g, x, y, r, dark, lit) {
  for (let k = 0; k < 6; k++) {
    const a = rnd(0, Math.PI * 2), d = rnd(0, r * 0.6), rr = r * rnd(0.45, 0.75);
    g.fillStyle = dark; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, rr, 0, Math.PI * 2); g.fill();
  }
  for (let k = 0; k < 4; k++) {
    const a = rnd(-2.6, -0.5), d = rnd(r * 0.2, r * 0.6);
    g.fillStyle = lit; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, r * rnd(0.22, 0.38), 0, Math.PI * 2); g.fill();
  }
}

export class Sky {
  constructor() {
    this.ok = typeof document !== 'undefined';
    this.clouds = Array.from({ length: 7 }, (_, i) => ({ x: i * 220 + rnd(0, 120), y: rnd(70, 260), w: rnd(90, 170), z: rnd(0.04, 0.12) }));
    this.critters = Array.from({ length: 30 }, () => ({ x: rnd(0, W), y: rnd(120, FLOOR - 30), z: rnd(0.4, 1), ph: rnd(0, 7), moth: Math.random() < 0.3 }));
    this.flock = null; this.flockT = rnd(2, 6);
    if (this.ok) this.build();
  }

  build() {
    // far mountains, blue with distance, a snowy tip or two
    this.mountains = strip(H, (g) => {
      for (const [base, amp, col] of [[360, 120, '#8d7aa8'], [400, 90, '#6f6a96']]) {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
        for (let x = 0; x <= TILE; x += 16) g.lineTo(x, base - amp * Math.abs(Math.sin(x / TILE * Math.PI * 3 + base)) - 20 * Math.sin(x * 0.04));
        g.lineTo(TILE, H); g.closePath(); g.fill();
      }
      g.fillStyle = 'rgba(255,237,213,.5)';
      for (let x = 0; x < TILE; x += 320) { g.beginPath(); g.moveTo(x + 150, 250); g.lineTo(x + 130, 275); g.lineTo(x + 172, 275); g.fill(); }
    });
    // a misty valley with a river catching the sun
    this.valley = strip(H, (g) => {
      g.fillStyle = '#4f5d6e'; g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= TILE; x += 20) g.lineTo(x, 440 - 40 * Math.sin(x / TILE * Math.PI * 4) - 14 * Math.sin(x * 0.05));
      g.lineTo(TILE, H); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(253,186,116,.7)'; g.lineWidth = 3; g.beginPath();
      for (let x = 0; x <= TILE; x += 10) { const y = 480 + 18 * Math.sin(x / TILE * Math.PI * 6); x ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    });
    // rolling hills of forest
    this.hills = strip(H, (g) => {
      g.fillStyle = '#2f4a3c'; g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= TILE; x += 20) g.lineTo(x, 500 - 50 * Math.sin(x / TILE * Math.PI * 2 + 1) - 12 * Math.sin(x * 0.07));
      g.lineTo(TILE, H); g.closePath(); g.fill();
      for (let i = 0; i < 70; i++) { const x = rnd(0, TILE); crown(g, x, 500 - 50 * Math.sin(x / TILE * Math.PI * 2 + 1) + rnd(0, 30), rnd(10, 18), '#2a4536', '#4a5e3a'); }
    });
    // the sea of crowns below
    this.sea = strip(H, (g) => {
      g.fillStyle = '#1f3a2a'; g.fillRect(0, 560, TILE, H - 560);
      for (let i = 0; i < 60; i++) crown(g, rnd(0, TILE), rnd(560, 620), rnd(22, 40), `hsl(${rnd(120, 150)}, 30%, ${rnd(15, 20)}%)`, `hsl(${rnd(40, 70)}, 45%, ${rnd(32, 40)}%)`);
    });
    // the crowns right under you: what you hit when you fall
    this.near = strip(H - FLOOR + 220, (g) => {
      g.fillStyle = '#132a1c'; g.fillRect(0, 40, TILE, H);
      for (let i = 0; i < 46; i++) crown(g, rnd(0, TILE), rnd(30, 70), rnd(30, 52), `hsl(${rnd(120, 145)}, 35%, ${rnd(11, 16)}%)`, `hsl(${rnd(35, 60)}, 55%, ${rnd(30, 38)}%)`);
    });
  }

  tile(ctx, img, cam, p, y = 0) {
    let x = -((cam * p) % TILE + TILE) % TILE;
    for (; x < W; x += TILE) ctx.drawImage(img, x, y);
  }

  /** Everything behind the trees, in screen space. dusk: 0 (late afternoon) … 1 (sun nearly down). */
  back(ctx, cam, t, dt, dusk, band) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, dusk > 0.5 ? '#3b2f63' : '#5a7fc0');
    sky.addColorStop(0.45, dusk > 0.5 ? '#c2577a' : '#f2a477');
    sky.addColorStop(0.75, '#ffd08a');
    sky.addColorStop(1, '#ffe7b0');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H + band);
    // the low sun with its glow, sinking a little further each level
    const sx = W * 0.68 - cam * 0.01, sy = 300 + dusk * 110;
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 260);
    glow.addColorStop(0, 'rgba(255,244,214,.95)'); glow.addColorStop(0.15, 'rgba(255,214,140,.6)'); glow.addColorStop(1, 'rgba(255,190,120,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff6dc'; ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fill();
    // high clouds lit from below
    for (const c of this.clouds) {
      c.x -= 6 * dt;
      const x = ((c.x - cam * c.z) % (W + 400) + W + 400) % (W + 400) - 200;
      ctx.fillStyle = 'rgba(255,226,196,.55)';
      ctx.beginPath(); ctx.ellipse(x, c.y, c.w, c.w * 0.18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,170,140,.35)';
      ctx.beginPath(); ctx.ellipse(x + c.w * 0.2, c.y + 6, c.w * 0.7, c.w * 0.1, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (!this.ok) return;
    this.tile(ctx, this.mountains, cam, 0.05);
    this.haze(ctx, 300, 200, 0.25);
    this.tile(ctx, this.valley, cam, 0.12);
    this.haze(ctx, 400, 160, 0.3);
    this.tile(ctx, this.hills, cam, 0.25);
    this.haze(ctx, 470, 140, 0.25);
    // sunbeams fanning out from the sun
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const a = -0.5 + i * 0.25 + Math.sin(t * 0.1 + i) * 0.03;
      ctx.fillStyle = `rgba(255,220,160,${0.035 + 0.02 * Math.sin(t * 0.4 + i * 2)})`;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 900 * Math.cos(a), sy + 900 * Math.sin(a + 0.6)); ctx.lineTo(sx - 900 * Math.cos(a + 0.1), sy + 900 * Math.sin(a + 0.7)); ctx.fill();
    }
    ctx.restore();
    this.tile(ctx, this.sea, cam, 0.5);
    // a flock crossing far away
    if (!this.flock && (this.flockT -= dt) <= 0) this.flock = { x: W + 30, y: rnd(150, 300), n: Math.floor(rnd(5, 9)) };
    if (this.flock) {
      const f = this.flock; f.x -= 50 * dt;
      ctx.strokeStyle = 'rgba(60,40,60,.55)'; ctx.lineWidth = 1.5;
      for (let i = 0; i < f.n; i++) {
        const bx = f.x + i * 15, by = f.y + Math.abs(i - f.n / 2) * 6, w = Math.sin(t * 9 + i) * 3;
        ctx.beginPath(); ctx.moveTo(bx - 6, by - w); ctx.quadraticCurveTo(bx, by + 2, bx + 6, by - w); ctx.stroke();
      }
      if (f.x + f.n * 15 < -20) { this.flock = null; this.flockT = rnd(6, 14); }
    }
    // a warm wash over the far layers, deeper towards dusk
    ctx.fillStyle = `rgba(255,150,90,${0.05 + dusk * 0.1})`; ctx.fillRect(0, 0, W, H + band);
  }

  haze(ctx, y, h, a) {
    const m = ctx.createLinearGradient(0, y, 0, y + h);
    m.addColorStop(0, 'rgba(255,214,170,0)'); m.addColorStop(0.5, `rgba(255,214,170,${a})`); m.addColorStop(1, 'rgba(255,214,170,0)');
    ctx.fillStyle = m; ctx.fillRect(0, y, W, h);
  }

  /** The crowns right under the glide (screen space): the "floor". */
  floor(ctx, cam, band) {
    if (!this.ok) { ctx.fillStyle = '#132a1c'; ctx.fillRect(0, FLOOR, W, H + band - FLOOR); return; }
    this.tile(ctx, this.near, cam, 1, FLOOR - 50);
    if (band > 0) { ctx.fillStyle = '#132a1c'; ctx.fillRect(0, H, W, band); }
  }

  /** Moths and fireflies, more of them as the sun goes down (screen space). */
  bugs(ctx, cam, t, dusk) {
    const n = Math.round(6 + dusk * 24);
    for (let i = 0; i < n && i < this.critters.length; i++) {
      const m = this.critters[i];
      const x = ((m.x + Math.sin(t * 0.7 + m.ph) * 30 - cam * m.z) % (W + 20) + W + 20) % (W + 20) - 10, y = m.y + Math.cos(t * 0.6 + m.ph) * 20;
      if (m.moth) {
        const flap = Math.abs(Math.sin(t * 16 + m.ph));
        ctx.fillStyle = 'rgba(255,237,213,.6)';
        for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + sd * 3 * flap, y, 3 * flap + 0.6, 2.4, sd * 0.4, 0, Math.PI * 2); ctx.fill(); }
      } else {
        ctx.fillStyle = `rgba(217,249,157,${(0.3 + 0.4 * Math.sin(t * 3 + m.ph)) * (0.3 + dusk)})`;
        ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}
