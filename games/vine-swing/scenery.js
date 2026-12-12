// Vine Swing — the jungle around the vines (looks only: nothing here touches play, so Math.random is fine).
//
// Layers, back to front, each a pre-drawn strip that repeats sideways and slides with its own parallax:
//   sky haze → misty hills with a waterfall → far canopy crowns → light shafts → big trunks with
//   buttress roots, moss and lianas → (the vines, the river, the gibbon: game.js) → giant leaves in front.
// Plus the living bits drawn every frame: drifting motes and fireflies, butterflies, a flock of birds
// now and then, mist over the river, lily pads, and the canopy's leaf clusters.
import { W, H, CANOPY, RIVER } from './world.js';

const TILE = 960;
const rnd = (a, b) => a + Math.random() * (b - a);

function strip(h, draw) {
  const c = document.createElement('canvas');
  c.width = TILE; c.height = h;
  const g = c.getContext('2d');
  // draw twice, shifted by a tile, so whatever crosses the right edge comes back in on the left
  for (const off of [0, -TILE]) { g.save(); g.translate(off, 0); draw(g, off); g.restore(); }
  return c;
}

/** One leaf: a pointed oval with a midrib. */
export function leaf(g, x, y, len, wid, ang, col, rib = 'rgba(0,0,0,.18)') {
  g.save(); g.translate(x, y); g.rotate(ang);
  g.fillStyle = col;
  g.beginPath(); g.moveTo(0, 0);
  g.quadraticCurveTo(len * 0.45, -wid, len, 0);
  g.quadraticCurveTo(len * 0.45, wid, 0, 0);
  g.fill();
  g.strokeStyle = rib; g.lineWidth = Math.max(1, wid * 0.08);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.92, 0); g.stroke();
  g.restore();
}

/** A split, many-fingered jungle leaf (monstera-like) fanned from its stem. */
function bigLeaf(g, x, y, size, ang, col) {
  for (let k = -3; k <= 3; k++) leaf(g, x, y, size * (1 - Math.abs(k) * 0.08), size * 0.16, ang + k * 0.2, col, 'rgba(0,0,0,.25)');
}

export class Scenery {
  constructor() {
    this.ok = typeof document !== 'undefined';
    this.t = 0;
    this.motes = Array.from({ length: 34 }, () => ({ x: rnd(0, W), y: rnd(80, RIVER - 40), z: rnd(0.3, 0.9), ph: rnd(0, 7), fly: Math.random() < 0.4 }));
    this.butterflies = Array.from({ length: 5 }, () => ({ x: rnd(0, 3000), y: rnd(150, 560), ph: rnd(0, 7), col: ['#f472b6', '#38bdf8', '#facc15', '#fb923c', '#a78bfa'][Math.floor(rnd(0, 5))] }));
    this.flock = null; this.flockT = rnd(3, 8);
    this.pads = Array.from({ length: 60 }, (_, i) => ({ x: i * 110 + rnd(-30, 30), r: rnd(9, 16), flower: Math.random() < 0.25 }));
    if (this.ok) this.build();
  }

  build() {
    // misty hills with a waterfall
    this.hills = strip(H, (g) => {
      for (const [base, amp, col] of [[300, 70, '#3f7f6a'], [360, 55, '#2f6b55']]) {
        g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
        for (let x = 0; x <= TILE; x += 20) g.lineTo(x, base - amp * (0.5 + 0.5 * Math.sin(x / TILE * Math.PI * 4 + base)) - 18 * Math.sin(x * 0.031));
        g.lineTo(TILE, H); g.closePath(); g.fill();
      }
      // the waterfall's rock and pool
      g.fillStyle = '#2a5a48'; g.fillRect(610, 250, 70, 200);
      g.fillStyle = 'rgba(220,245,255,.25)'; g.beginPath(); g.ellipse(645, 450, 70, 14, 0, 0, Math.PI * 2); g.fill();
    });
    // far canopy: rounded tree crowns
    this.crowns = strip(H, (g) => {
      for (let i = 0; i < 26; i++) {
        const x = rnd(0, TILE), y = rnd(330, 470), r = rnd(40, 80);
        g.fillStyle = `hsl(${rnd(135, 160)}, 35%, ${rnd(17, 23)}%)`;
        g.fillRect(x - 5, y, 10, H - y);
        for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + rnd(-r, r) * 0.7, y + rnd(-r, r) * 0.4, r * rnd(0.5, 0.8), 0, Math.PI * 2); g.fill(); }
      }
    });
    // big trunks with buttress roots, moss and lianas
    this.trunks = strip(H, (g) => {
      for (let i = 0; i < 4; i++) {
        const x = i * 240 + rnd(30, 140), w = rnd(34, 54);
        const bark = g.createLinearGradient(x, 0, x + w, 0);
        bark.addColorStop(0, '#2b1d12'); bark.addColorStop(0.45, '#4a3220'); bark.addColorStop(1, '#22170e');
        g.fillStyle = bark; g.fillRect(x, 0, w, H);
        g.beginPath(); g.moveTo(x - 46, H); g.quadraticCurveTo(x - 4, H - 70, x, H - 200); g.lineTo(x + w, H - 200);   // buttress roots
        g.quadraticCurveTo(x + w + 4, H - 70, x + w + 50, H); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2;
        for (let y = 40; y < H; y += rnd(30, 60)) { g.beginPath(); g.moveTo(x + rnd(4, w - 4), y); g.lineTo(x + rnd(4, w - 4), y + rnd(20, 40)); g.stroke(); }
        // moss on the bark and strands hanging off it
        for (let k = 0; k < 14; k++) leaf(g, x + rnd(0, w), rnd(80, H - 200), rnd(10, 18), rnd(4, 7), rnd(0, 6.3), `hsl(${rnd(85, 120)}, 45%, ${rnd(22, 32)}%)`);
        g.strokeStyle = 'rgba(132,204,22,.35)'; g.lineWidth = 1.5;
        for (let k = 0; k < 5; k++) { const mx = x + rnd(-10, w + 10), my = rnd(60, 300); g.beginPath(); g.moveTo(mx, my); g.quadraticCurveTo(mx + rnd(-6, 6), my + 40, mx + rnd(-4, 4), my + rnd(50, 110)); g.stroke(); }
        // an epiphyte clump and a liana looping to the next trunk
        bigLeaf(g, x + w * 0.5, rnd(180, 380), rnd(26, 36), rnd(-2.6, -0.5), '#245a2a');
        g.strokeStyle = 'rgba(28,38,18,.55)'; g.lineWidth = 1.8;
        const y0 = rnd(90, 200); g.beginPath(); g.moveTo(x + w, y0); g.quadraticCurveTo(x + w + 90, y0 + rnd(90, 160), x + w + 200, y0 + rnd(-20, 30)); g.stroke();
      }
    });
    // giant leaves framing the bottom (in front of everything, a dark silhouette)
    this.front = strip(160, (g) => {
      for (let i = 0; i < 9; i++) {
        const x = rnd(0, TILE);
        bigLeaf(g, x, 175, rnd(50, 85), rnd(-2.4, -0.8), `hsl(${rnd(130, 150)}, 45%, ${rnd(7, 11)}%)`);
      }
      for (let i = 0; i < 26; i++) leaf(g, rnd(0, TILE), 165, rnd(30, 60), rnd(6, 10), rnd(-2.8, -0.35), `hsl(${rnd(110, 150)}, 40%, ${rnd(9, 14)}%)`);
    });
    // the canopy above: a band of overlapping leaves
    this.canopy = strip(110, (g) => {
      g.fillStyle = '#3a2814'; g.fillRect(0, CANOPY - 16, TILE, 10);
      for (let i = 0; i < 140; i++) leaf(g, rnd(0, TILE), rnd(0, 50), rnd(18, 34), rnd(6, 11), rnd(0.3, 2.8), `hsl(${rnd(100, 150)}, ${rnd(40, 60)}%, ${rnd(18, 32)}%)`);
      for (let i = 0; i < 20; i++) {                                                    // leaves dangling under the branch
        const x = rnd(0, TILE); g.strokeStyle = '#3f6212'; g.lineWidth = 1.2;
        const l = rnd(14, 40); g.beginPath(); g.moveTo(x, CANOPY - 6); g.lineTo(x + rnd(-4, 4), CANOPY - 6 + l); g.stroke();
        leaf(g, x, CANOPY - 6 + l, rnd(10, 16), rnd(4, 6), rnd(1.2, 1.9), '#4d7c0f');
      }
    });
  }

  /** A soft band of mist (fades in and out at its edges). */
  mist(ctx, y, h, a) {
    const m = ctx.createLinearGradient(0, y, 0, y + h);
    m.addColorStop(0, 'rgba(220,240,230,0)'); m.addColorStop(0.5, `rgba(220,240,230,${a})`); m.addColorStop(1, 'rgba(220,240,230,0)');
    ctx.fillStyle = m; ctx.fillRect(0, y, W, h);
  }

  /** Draw one strip repeating across the screen at parallax p (cam × p), at height y. */
  tile(ctx, img, cam, p, y = 0) {
    let x = -((cam * p) % TILE + TILE) % TILE;
    for (; x < W; x += TILE) ctx.drawImage(img, x, y);
  }

  /** Everything behind the vines, in screen space. */
  back(ctx, cam, t, dt) {
    this.t = t;
    // sky haze, brighter near the top of the canopy
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#9bd3a4'); sky.addColorStop(0.25, '#4f9b72'); sky.addColorStop(0.6, '#1f5e3f'); sky.addColorStop(1, '#0b2e1d');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    if (!this.ok) return;
    this.tile(ctx, this.hills, cam, 0.08);
    // the waterfall: falling white streaks on the hills' rock, in every repeat
    const wx0 = -((cam * 0.08) % TILE + TILE) % TILE;
    for (let wx = wx0 + 622; wx < W + TILE; wx += TILE) {
      if (wx > W + 60) break;
      ctx.fillStyle = 'rgba(235,250,255,.55)'; ctx.fillRect(wx, 252, 46, 196);
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      for (let k = 0; k < 6; k++) { const y = 252 + ((t * 160 + k * 33) % 196); ctx.fillRect(wx + 4 + k * 7, y, 3, 18); }
    }
    // mist between the layers
    this.mist(ctx, 300, 130, 0.16);
    this.tile(ctx, this.crowns, cam, 0.22);
    this.mist(ctx, 380, 160, 0.10);
    // light shafts
    ctx.fillStyle = 'rgba(254,249,195,.06)';
    for (let i = 0; i < 4; i++) {
      const x = ((i * 190 - cam * 0.15) % (W + 200) + W + 200) % (W + 200) - 100;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 60, 0); ctx.lineTo(x + 180, H); ctx.lineTo(x + 90, H); ctx.closePath(); ctx.fill();
    }
    this.tile(ctx, this.trunks, cam, 0.45);
    // a green haze over the trunks keeps them back, so the gibbon and the vines stand out
    ctx.fillStyle = 'rgba(34,84,58,.38)'; ctx.fillRect(0, 0, W, H);
    // a flock of birds crossing far away now and then
    if (!this.flock && (this.flockT -= dt) <= 0) this.flock = { x: -40, y: rnd(110, 250), n: Math.floor(rnd(4, 8)) };
    if (this.flock) {
      const f = this.flock; f.x += 70 * dt;
      ctx.strokeStyle = 'rgba(20,40,30,.6)'; ctx.lineWidth = 1.6;
      for (let i = 0; i < f.n; i++) {
        const bx = f.x - i * 16, by = f.y + Math.abs(i - f.n / 2) * 7, w = Math.sin(t * 10 + i) * 3;
        ctx.beginPath(); ctx.moveTo(bx - 6, by - w); ctx.quadraticCurveTo(bx, by + 2, bx + 6, by - w); ctx.stroke();
      }
      if (f.x - f.n * 16 > W + 20) { this.flock = null; this.flockT = rnd(6, 14); }
    }
    // drifting motes in the light, fireflies lower down
    for (const m of this.motes) {
      m.x += Math.sin(t * 0.7 + m.ph) * 6 * dt; m.y += Math.cos(t * 0.5 + m.ph) * 5 * dt;
      const x = ((m.x - cam * m.z) % (W + 20) + W + 20) % (W + 20) - 10;
      const a = m.fly ? 0.35 + 0.35 * Math.sin(t * 3 + m.ph) : 0.25;
      ctx.fillStyle = m.fly ? `rgba(217,249,157,${a})` : `rgba(254,252,232,${a})`;
      ctx.beginPath(); ctx.arc(x, m.y, m.fly ? 2.2 : 1.4, 0, Math.PI * 2); ctx.fill();
    }
  }

  /** In world space (after the camera translate), behind the vines: the river's lily pads and mist. */
  river(ctx, cam, t) {
    const ry = RIVER + 8;
    for (const p of this.pads) {
      if (p.x < cam - 30 || p.x > cam + W + 30) continue;
      const y = ry + 14 + Math.sin(t * 1.5 + p.x) * 1.5;
      ctx.fillStyle = '#3f8f3a'; ctx.beginPath(); ctx.ellipse(p.x, y, p.r, p.r * 0.38, 0, 0.25, Math.PI * 2 - 0.25); ctx.lineTo(p.x, y); ctx.fill();
      if (p.flower) { ctx.fillStyle = '#fbcfe8'; ctx.beginPath(); ctx.arc(p.x + 3, y - 3, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(p.x + 3, y - 3, 1.3, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.fillStyle = 'rgba(220,240,235,.12)';
    for (let k = 0; k < 3; k++) { const x = cam + ((t * 12 + k * 190) % (W + 240)) - 120; ctx.beginPath(); ctx.ellipse(x, ry - 8, 160, 18, 0, 0, Math.PI * 2); ctx.fill(); }
  }

  /** In world space: butterflies fluttering between the vines. */
  life(ctx, cam, t) {
    for (const b of this.butterflies) {
      const x = b.x + Math.sin(t * 0.4 + b.ph) * 60, y = b.y + Math.sin(t * 1.3 + b.ph) * 30;
      if (x < cam - 20 || x > cam + W + 20) continue;
      const flap = Math.abs(Math.sin(t * 14 + b.ph));
      ctx.fillStyle = b.col;
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + sd * 4 * flap, y, 5 * flap + 0.8, 4, sd * 0.4, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#1f2937'; ctx.fillRect(x - 0.8, y - 3, 1.6, 6);
    }
  }

  /** The canopy band (world space parallax 1, drawn in screen space). */
  canopyBand(ctx, cam) { if (this.ok) this.tile(ctx, this.canopy, cam, 1, 0); }

  /** Giant leaves in front of everything, along the bottom, sliding faster than the world. */
  frontLeaves(ctx, cam) { if (this.ok) this.tile(ctx, this.front, cam, 1.35, H - 160); }
}
