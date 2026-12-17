// ─────────────────────────────────────────────────────────────
//  POOL — drawing the table (canvas 2D): the frame, cloth, pockets and lamp light (drawn once per size
//  into a layer), the balls (each painted pixel by pixel as a lit, turning sphere, so stripes and
//  numbers roll as the ball does), the cue, the aiming guide and the ball-in-hand marker.
//  Looks only: nothing here changes the game. A phone held upright gets the table standing up.
// ─────────────────────────────────────────────────────────────
import { POOL } from './physics.js';

export const BALL_COLORS = { 0: '#f5f1e6', 1: '#f2b705', 2: '#1d4fc4', 3: '#d42a2a', 4: '#6b2fa0', 5: '#f06a12', 6: '#178a43', 7: '#7d1d24', 8: '#15151a' };
// snooker: 1–15 the reds, 16–21 yellow, green, brown, blue, pink, black
export const SNOOKER_COLORS = { 0: '#f3efe2', red: '#b8141f', 16: '#f2c312', 17: '#17703a', 18: '#6e3b1c', 19: '#1f4db5', 20: '#ee7fa8', 21: '#121214' };
const BILLIARD_COLORS = { white: '#f3efe2', yellow: '#f2d23a', red: '#b8141f' };
const snookerColor = (n) => (n >= 1 && n <= 15 ? SNOOKER_COLORS.red : SNOOKER_COLORS[n] || SNOOKER_COLORS[0]);
const colorOf = (n) => BALL_COLORS[n > 8 ? n - 8 : n];
const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];

const LOOKS = {
  frost: { cloth: ['#2a86c4', '#145a8f', '#0d3f68'], cushion: '#11507f', rail: ['#22303f', '#121b26', '#2d4052'], railEdge: '#5d7f99', diamond: '#dff4ff', pocket: '#05090d', pocketRim: '#3c5366', floor: ['#121a2a', '#0b111c'], lamp: 'rgba(190,230,255,', spot: '#bfe6ff' },
  // the snooker hall: championship green in a dark mahogany frame, under one long lamp
  hall: { cloth: ['#2f8f45', '#237a39', '#16592a'], cushion: '#1c6a31', rail: ['#4a2010', '#2c1208', '#6b3219'], railEdge: '#8a5a2b', diamond: '#e8d3a0', pocket: '#050302', pocketRim: '#3a2414', floor: ['#1c130d', '#0d0906'], lamp: 'rgba(255,236,190,', spot: '#f6f1df' },
  classic: { cloth: ['#2f8a4a', '#1d6b36', '#124a26'], cushion: '#185c2e', rail: ['#5a2d17', '#3b1c0d', '#7a4225'], railEdge: '#a06a3c', diamond: '#f4e6c2', pocket: '#070504', pocketRim: '#2a1a10', floor: ['#2a1d14', '#1a120c'], lamp: 'rgba(255,226,160,', spot: '#fff6dc' },
};

export class TableView {
  constructor(canvas, table = POOL) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.tb = table; this.look = table.kind === 'snooker' ? 'hall' : 'frost';
    this.snooker = table.kind === 'snooker';
    this.layer = document.createElement('canvas');
    this.sprites = new Map();   // ball number → { canvas, size }
    this.orient = new Map();    // ball number → 3×3 rotation (body → table), plus last position
    this.rail = table.kind === 'snooker' ? 120 : 110;   // the wooden frame round the cushions (mm)
  }
  setLook(l) { this.look = this.tb.kind === 'snooker' ? 'hall' : LOOKS[l] ? l : 'frost'; this.paintLayer(); }

  /** Fit the canvas to its box. Upright (portrait) when the box is much taller than wide. */
  resize(boxW, maxH) {
    const { W, H } = this.tb, m = this.rail + 70;
    const portrait = boxW < 640 && maxH > boxW * 1.25;
    const worldW = (portrait ? H : W) + 2 * m, worldH = (portrait ? W : H) + 2 * m;
    const s = Math.min(boxW / worldW, maxH / worldH);
    const cssW = Math.floor(worldW * s), cssH = Math.floor(worldH * s);
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    this.portrait = portrait; this.s = s; this.dpr = dpr; this.m = m;
    this.cv.style.width = cssW + 'px'; this.cv.style.height = cssH + 'px';
    this.cv.width = Math.round(cssW * dpr); this.cv.height = Math.round(cssH * dpr);
    this.layer.width = this.cv.width; this.layer.height = this.cv.height;
    // table (mm) → canvas pixels
    const k = s * dpr, o = m * k;
    this.mx = portrait ? [0, -k, k, 0, o, o + W * k] : [k, 0, 0, k, o, o];
    this.paintLayer();
    this.sprites.clear();
  }
  /** A point on the page (CSS pixels inside the canvas) → the table (mm). */
  toTable(px, py) {
    const k = this.s, o = this.m * k, { W } = this.tb;
    return this.portrait ? { x: W - (py - o) / k, y: (px - o) / k } : { x: (px - o) / k, y: (py - o) / k };
  }
  /** mm on the table → CSS pixels (for the length of a drag, etc.) */
  get pxPerMm() { return this.s; }
  world(ctx = this.ctx) { ctx.setTransform(...this.mx); }

  paintLayer() {
    if (!this.mx) return;
    const c = this.layer.getContext('2d'), L = LOOKS[this.look], { W, H, POCKETS, R } = this.tb, rw = this.rail;
    c.setTransform(1, 0, 0, 1, 0, 0);
    // the floor round the table, under the lamp
    const fl = c.createLinearGradient(0, 0, 0, this.layer.height);
    fl.addColorStop(0, L.floor[0]); fl.addColorStop(1, L.floor[1]);
    c.fillStyle = fl; c.fillRect(0, 0, this.layer.width, this.layer.height);
    c.globalAlpha = 0.08; c.strokeStyle = '#000'; c.lineWidth = 2 * this.dpr;
    for (let x = 0; x < this.layer.width; x += 26 * this.dpr) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, this.layer.height); c.stroke(); }
    c.globalAlpha = 1;
    this.world(c);
    // the table's shadow on the floor
    c.save(); c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 60 * this.dpr; c.shadowOffsetY = 18 * this.dpr;
    c.fillStyle = '#000'; roundRect(c, -rw, -rw, W + 2 * rw, H + 2 * rw, 60); c.fill(); c.restore();
    // the wooden frame
    const rg = c.createLinearGradient(0, -rw, 0, H + rw);
    rg.addColorStop(0, L.rail[2]); rg.addColorStop(0.07, L.rail[0]); rg.addColorStop(0.5, L.rail[1]); rg.addColorStop(0.93, L.rail[0]); rg.addColorStop(1, L.rail[2]);
    c.fillStyle = rg; roundRect(c, -rw, -rw, W + 2 * rw, H + 2 * rw, 60); c.fill();
    c.strokeStyle = L.railEdge; c.lineWidth = 6; roundRect(c, -rw + 8, -rw + 8, W + 2 * rw - 16, H + 2 * rw - 16, 52); c.stroke();
    // the cushions (a darker band of cloth) and the bed of the table
    c.fillStyle = L.cushion; c.fillRect(-40, -40, W + 80, H + 80);
    const cg = c.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, W * 0.62);
    cg.addColorStop(0, L.cloth[0]); cg.addColorStop(0.6, L.cloth[1]); cg.addColorStop(1, L.cloth[2]);
    c.fillStyle = cg;
    c.fillRect(0, 0, W, H);
    // jaw facings: cloth into each pocket
    c.fillStyle = L.cloth[1];
    for (const q of POCKETS) { c.beginPath(); c.arc(q.x, q.y, q.r + 22, 0, Math.PI * 2); c.fill(); }
    // the cushion noses: a fine light line
    c.strokeStyle = 'rgba(255,255,255,.10)'; c.lineWidth = 3;
    for (const [x1, y1, x2, y2] of this.tb.RAILS) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
    // cloth weave (very faint), seeded so it doesn't shimmer
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    c.globalAlpha = 0.05; c.fillStyle = '#fff';
    for (let i = 0; i < 1400; i++) c.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 6, 1.5);
    c.globalAlpha = 1;
    // pockets
    for (const q of POCKETS) {
      c.fillStyle = L.pocketRim; c.beginPath(); c.arc(q.x, q.y, q.r + 12, 0, Math.PI * 2); c.fill();
      const pg = c.createRadialGradient(q.x, q.y, 2, q.x, q.y, q.r + 4);
      pg.addColorStop(0, '#000'); pg.addColorStop(0.75, L.pocket); pg.addColorStop(1, '#1b1b1b');
      c.fillStyle = pg; c.beginPath(); c.arc(q.x, q.y, q.r + 4, 0, Math.PI * 2); c.fill();
    }
    if (this.snooker) { this.paintMarkings(c, L); }
    else {
    // diamonds on the frame
    c.fillStyle = L.diamond;
    for (let i = 1; i < 8; i++) { if (i === 4) continue; const x = (W * i) / 8; diamond(c, x, -rw / 2, 9); diamond(c, x, H + rw / 2, 9); }
    for (let i = 1; i < 4; i++) { const y = (H * i) / 4; diamond(c, -rw / 2, y, 9); diamond(c, W + rw / 2, y, 9); }
    // the head string and the foot spot
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 3; c.setLineDash([14, 16]);
    c.beginPath(); c.moveTo(this.tb.HEAD_X, 0); c.lineTo(this.tb.HEAD_X, H); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(this.tb.FOOT.x, this.tb.FOOT.y, 6, 0, Math.PI * 2); c.fill();
    }
    // the lamp: a warm pool of light on the cloth, darker at the ends
    c.setTransform(1, 0, 0, 1, 0, 0);
    const cx = this.layer.width / 2, cy = this.layer.height / 2, big = Math.max(this.layer.width, this.layer.height);
    if (this.snooker) {
      // one long lamp over the table: light along it, the hall dark beyond
      const along = this.portrait ? this.layer.height : this.layer.width, across = this.portrait ? this.layer.width : this.layer.height;
      c.save(); c.translate(cx, cy); if (this.portrait) c.rotate(Math.PI / 2); c.scale(along / across, 1);
      const hg = c.createRadialGradient(0, 0, across * 0.08, 0, 0, across * 0.7);
      hg.addColorStop(0, `${L.lamp}0.13)`); hg.addColorStop(0.5, `${L.lamp}0.04)`); hg.addColorStop(0.8, 'rgba(0,0,0,0.25)'); hg.addColorStop(1, 'rgba(0,0,0,0.6)');
      c.fillStyle = hg; c.fillRect(-across, -across, 2 * across, 2 * across); c.restore();
      return;
    }
    const lg = c.createRadialGradient(cx, cy, big * 0.05, cx, cy, big * 0.62);
    lg.addColorStop(0, `${L.lamp}0.16)`); lg.addColorStop(0.45, `${L.lamp}0.05)`); lg.addColorStop(1, 'rgba(0,0,0,0.42)');
    c.fillStyle = lg; c.fillRect(0, 0, this.layer.width, this.layer.height);
    void R;
  }

  /** Snooker's markings: the baulk line, the D, the colours' spots; brass-capped pockets. */
  paintMarkings(c, L) {
    const { H, HEAD_X, D, SPOTS, POCKETS } = this.tb;
    c.strokeStyle = 'rgba(255,255,255,.42)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(HEAD_X, 0); c.lineTo(HEAD_X, H); c.stroke();
    c.beginPath(); c.arc(HEAD_X, H / 2, D, Math.PI / 2, Math.PI * 1.5); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.5)';
    for (const k of Object.keys(SPOTS)) { const p = SPOTS[k]; c.beginPath(); c.arc(p.x, p.y, 4.5, 0, Math.PI * 2); c.fill(); }
    // brass pocket plates on the frame
    for (const q of POCKETS) {
      c.strokeStyle = 'rgba(214,170,90,.75)'; c.lineWidth = 10;
      c.beginPath(); c.arc(q.x, q.y, q.r + 30, 0, Math.PI * 2); c.stroke();
    }
    // an inlaid line round the frame
    c.strokeStyle = 'rgba(232,211,160,.25)'; c.lineWidth = 3; const rw = this.rail;
    roundRect(c, -rw + 30, -rw + 30, this.tb.W + 2 * rw - 60, H + 2 * rw - 60, 30); c.stroke();
    void L;
  }

  /** A ball's turn since the last frame (rolling over the cloth): kept for its stripes and number. */
  roll(b) {
    const key = b.c || b.n;
    let o = this.orient.get(key);
    if (!o) { o = { m: startOrient(b.n), x: b.x, y: b.y }; this.orient.set(key, o); }
    const dx = b.x - o.x, dy = b.y - o.y, d = Math.sqrt(dx * dx + dy * dy);
    o.x = b.x; o.y = b.y;
    if (d > 0.01 && d < 400) rotate(o.m, -dy / d, dx / d, 0, d / this.tb.R);
  }
  resetOrient() { this.orient.clear(); }

  /**
   * Draw a frame. view = { balls, aim: { ux, uy, pull, show }, guide, hand: { x, y, ok } | null,
   * call: pocket | null, callable: bool, cueShake, highlight: [n…] }
   */
  draw(view) {
    const c = this.ctx, { R } = this.tb;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.layer, 0, 0);
    this.world(c);
    // the called pocket (8-Ball, on the 8)
    if (view.callable) for (let p = 0; p < 6; p++) {
      const q = this.tb.POCKETS[p], on = view.call === p;
      c.strokeStyle = on ? '#fde047' : 'rgba(253,224,71,.35)'; c.lineWidth = on ? 9 : 5;
      c.beginPath(); c.arc(q.x, q.y, q.r + 18, 0, Math.PI * 2); c.stroke();
    }
    // shadows, then balls
    const lamp = { x: this.tb.W / 2, y: this.tb.H / 2 };
    c.fillStyle = 'rgba(0,0,0,.35)';
    for (const b of view.balls) {
      if (!b.on) continue;
      const ox = (b.x - lamp.x) * 0.02, oy = (b.y - lamp.y) * 0.02;
      // the shadow falls down the screen, whichever way the table stands
      const [sx, sy] = this.portrait ? [-7, 5] : [5, 7];
      c.beginPath(); c.ellipse(b.x + ox + sx, b.y + oy + sy, this.portrait ? R * 0.92 : R * 1.02, this.portrait ? R * 1.02 : R * 0.92, 0, 0, Math.PI * 2); c.fill();
    }
    for (const b of view.balls) {
      if (!b.on) continue;
      if (view.highlight?.includes(b.n)) {
        c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 5;
        c.beginPath(); c.arc(b.x, b.y, R + 9, 0, Math.PI * 2); c.stroke();
      }
      this.drawBall(c, b);
    }
    if (view.hand) this.drawHand(c, view.hand);
    if (view.guide) this.drawGuide(c, view.guide);
    if (view.aim?.show) this.drawCue(c, view.balls.find((b) => b.n === 0), view.aim);
  }

  drawBall(c, b) {
    const { R } = this.tb;
    const px = Math.max(6, Math.round(R * this.s * this.dpr));   // radius in device pixels
    const key = b.c || b.n;   // billiards: the cue balls swap numbers each turn but keep their colours
    let sp = this.sprites.get(key);
    if (!sp || sp.px !== px) { const cv = document.createElement('canvas'); cv.width = cv.height = 2 * px + 2; sp = { cv, px, img: cv.getContext('2d').createImageData(2 * px + 2, 2 * px + 2) }; this.sprites.set(key, sp); }
    this.roll(b);
    paintSphere(sp, b.n, this.orient.get(key).m, this.portrait, this.snooker, b.c ? BILLIARD_COLORS[b.c] : null);
    const s = R * (2 * px + 2) / (2 * px);
    c.drawImage(sp.cv, b.x - s, b.y - s, 2 * s, 2 * s);
    // the number, on its white disc, where the disc faces up
    if (b.n > 0 && !this.snooker) {
      const m = this.orient.get(b.n).m;
      for (const sign of [1, -1]) {
        const zx = m[2] * sign, zy = m[5] * sign, zz = m[8] * sign;
        if (zz < 0.35) continue;
        c.save();
        c.translate(b.x + zx * R * 0.98, b.y + zy * R * 0.98);
        if (this.portrait) c.rotate(Math.PI / 2);
        const k = 0.45 + 0.55 * zz;
        c.scale(k, k);
        c.fillStyle = '#111'; c.globalAlpha = Math.min(1, (zz - 0.35) * 3);
        c.font = `700 ${R * 0.78}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(b.n), 0, R * 0.04);
        c.restore();
      }
    }
  }

  drawCue(c, cue, aim) {
    if (!cue?.on) return;
    const { R } = this.tb, L = LOOKS[this.look];
    const back = R + 14 + (aim.pull || 0) * 260, len = 1450;
    const tx = cue.x - aim.ux * back, ty = cue.y - aim.uy * back;
    const ex = tx - aim.ux * len, ey = ty - aim.uy * len;
    const nx = -aim.uy, ny = aim.ux;
    // shadow
    const [hx, hy] = this.portrait ? [-22, 14] : [14, 22];
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineCap = 'round'; c.lineWidth = 20;
    c.beginPath(); c.moveTo(tx + hx, ty + hy); c.lineTo(ex + hx, ey + hy); c.stroke();
    const seg = (a, b, w1, w2, col) => {
      const ax = tx - aim.ux * a, ay = ty - aim.uy * a, bx = tx - aim.ux * b, by = ty - aim.uy * b;
      c.fillStyle = col; c.beginPath();
      c.moveTo(ax + nx * w1, ay + ny * w1); c.lineTo(bx + nx * w2, by + ny * w2); c.lineTo(bx - nx * w2, by - ny * w2); c.lineTo(ax - nx * w1, ay - ny * w1); c.closePath(); c.fill();
    };
    seg(0, 4, 6.2, 6.4, '#3b82f6');                 // the chalked tip
    seg(4, 26, 6.4, 6.7, '#f4f1e8');               // the ferrule
    seg(26, 820, 6.7, 9.8, this.look === 'frost' ? '#e7d7b4' : '#e2c48f');   // the shaft (maple)
    seg(820, 860, 9.8, 10.2, '#cfd6dd');           // the joint
    seg(860, 1150, 10.2, 12.6, this.look === 'frost' ? '#1f3a56' : '#4a2312');   // the butt
    seg(1150, 1330, 12.6, 13.6, '#141414');        // the wrap
    seg(1330, len, 13.6, 14.2, this.look === 'frost' ? '#1f3a56' : '#4a2312');
    // a shine along the cue
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(tx - aim.ux * 30 + nx * 3, ty - aim.uy * 30 + ny * 3); c.lineTo(ex + nx * 6, ey + ny * 6); c.stroke();
    void L;
  }

  drawGuide(c, g) {
    const { R } = this.tb;
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3.5; c.setLineDash([]);
    c.beginPath(); c.moveTo(g.from.x, g.from.y); c.lineTo(g.to.x, g.to.y); c.stroke();
    // the ghost ball where the cue ball will be at contact
    c.beginPath(); c.arc(g.to.x, g.to.y, R, 0, Math.PI * 2);
    c.strokeStyle = g.bad ? 'rgba(248,113,113,.95)' : 'rgba(255,255,255,.85)'; c.lineWidth = 3; c.stroke();
    if (g.bad) { c.beginPath(); c.moveTo(g.to.x - R * 0.6, g.to.y - R * 0.6); c.lineTo(g.to.x + R * 0.6, g.to.y + R * 0.6); c.moveTo(g.to.x + R * 0.6, g.to.y - R * 0.6); c.lineTo(g.to.x - R * 0.6, g.to.y + R * 0.6); c.stroke(); }
    if (g.obj) {
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(g.obj.x, g.obj.y); c.lineTo(g.obj.x + g.obj.ux * g.obj.len, g.obj.y + g.obj.uy * g.obj.len); c.stroke();
    }
    if (g.cueAfter) {
      c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 2.5; c.setLineDash([10, 12]);
      c.beginPath(); c.moveTo(g.to.x, g.to.y); c.lineTo(g.to.x + g.cueAfter.ux * g.cueAfter.len, g.to.y + g.cueAfter.uy * g.cueAfter.len); c.stroke();
      c.setLineDash([]);
    }
  }

  drawHand(c, h) {
    const { R } = this.tb;
    c.strokeStyle = h.ok ? 'rgba(134,239,172,.9)' : 'rgba(248,113,113,.9)'; c.lineWidth = 4; c.setLineDash([8, 8]);
    c.beginPath(); c.arc(h.x, h.y, R + 16, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    if (h.kitchen === 'd') {
      c.fillStyle = 'rgba(255,255,255,.07)'; c.beginPath(); c.arc(this.tb.HEAD_X, this.tb.H / 2, this.tb.D, Math.PI / 2, Math.PI * 1.5); c.closePath(); c.fill();
    } else if (h.kitchen) {
      c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(0, 0, this.tb.HEAD_X, this.tb.H);
    }
  }
}

/**
 * Where the cue ball would go from here along (ux, uy): to the first ball it meets (with the object ball's
 * line and the cue ball's line after the hit) or to the cushion. bad: the first ball isn't a legal one.
 */
export function guideFor(balls, ux, uy, legal = null, tb = POOL, full = true) {
  const cue = balls.find((b) => b.n === 0), { R, W, H } = tb;
  let best = Infinity, hit = null;
  for (const b of balls) {
    if (!b.on || b.n === 0) continue;
    const fx = b.x - cue.x, fy = b.y - cue.y;
    const along = fx * ux + fy * uy; if (along <= 0) continue;
    const perp2 = fx * fx + fy * fy - along * along, rr = 4 * R * R;
    if (perp2 >= rr) continue;
    const t = along - Math.sqrt(rr - perp2);
    if (t < best) { best = t; hit = b; }
  }
  // the cushion (a box R inside the noses is close enough for a guide)
  const tx = ux > 0 ? (W - R - cue.x) / ux : ux < 0 ? (R - cue.x) / ux : Infinity;
  const ty = uy > 0 ? (H - R - cue.y) / uy : uy < 0 ? (R - cue.y) / uy : Infinity;
  const tr = Math.min(tx, ty);
  if (!hit || tr < best) return { from: cue, to: { x: cue.x + ux * tr, y: cue.y + uy * tr }, bad: false, obj: null, cueAfter: null };
  const to = { x: cue.x + ux * best, y: cue.y + uy * best };
  let ox = hit.x - to.x, oy = hit.y - to.y; const ol = Math.sqrt(ox * ox + oy * oy); ox /= ol; oy /= ol;
  const cut = ux * ox + uy * oy;                       // how full the hit is
  // the cue ball leaves at right angles to the object ball's line (a stun shot)
  let cx = ux - cut * ox, cy = uy - cut * oy; const cl = Math.sqrt(cx * cx + cy * cy) || 1; cx /= cl; cy /= cl;
  const bad = legal ? !legal.includes(hit.n) : false;
  return {
    from: cue, to, bad, n: hit.n,
    obj: bad ? null : { x: hit.x, y: hit.y, ux: ox, uy: oy, len: full ? 140 + 520 * cut : 120 + 140 * cut },
    cueAfter: bad || !full ? null : { ux: cx, uy: cy, len: 80 + 300 * (1 - cut) },
  };
}

// ── spheres ──
function startOrient(n) {
  const m = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  // each ball starts a little turned, the number mostly up
  rotate(m, 1, 0, 0, 0.35 + (n % 5) * 0.12);
  rotate(m, 0, 0, 1, n * 0.9);
  return m;
}
/** Turn m by angle a about the (table) axis (ax, ay, az). */
function rotate(m, ax, ay, az, a) {
  const l = Math.sqrt(ax * ax + ay * ay + az * az) || 1; ax /= l; ay /= l; az /= l;
  const c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  const r = [t * ax * ax + c, t * ax * ay - s * az, t * ax * az + s * ay,
    t * ax * ay + s * az, t * ay * ay + c, t * ay * az - s * ax,
    t * ax * az - s * ay, t * ay * az + s * ax, t * az * az + c];
  const out = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out[i * 3 + j] = r[i * 3] * m[j] + r[i * 3 + 1] * m[3 + j] + r[i * 3 + 2] * m[6 + j];
  // keep it a true rotation (re-orthonormalise the columns now and then)
  for (let k = 0; k < 9; k++) m[k] = out[k];
  if (Math.abs(m[0] * m[1] + m[3] * m[4] + m[6] * m[7]) > 1e-6) orthonormalise(m);
}
function orthonormalise(m) {
  const col = (j) => [m[j], m[3 + j], m[6 + j]], set = (j, v) => { m[j] = v[0]; m[3 + j] = v[1]; m[6 + j] = v[2]; };
  const norm = (v) => { const l = Math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2); return v.map((x) => x / l); };
  const a = norm(col(0)); let b = col(1); const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  b = norm([b[0] - d * a[0], b[1] - d * a[1], b[2] - d * a[2]]);
  const c3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  set(0, a); set(1, b); set(2, c3);
}
/** Paint a ball into its sprite: colour, stripe or solid, the number's white disc, lamp light and shine. */
function paintSphere(sp, n, m, portrait, plain = false, colour = null) {
  const { img, px } = sp, size = 2 * px + 2, d = img.data, base = rgb(colour || (plain ? snookerColor(n) : colorOf(n))), white = [246, 242, 230];
  const stripe = !plain && n >= 9, cue = n === 0 && !colour;
  // light from the lamp above, a little to one side (turned with the table on a phone)
  // (the sprite is drawn in table space, so on an upright phone the light turns with the table)
  let lx = -0.32, ly = -0.42; if (portrait) { lx = 0.42; ly = -0.32; }
  const lz = Math.sqrt(1 - lx * lx - ly * ly);
  let hx = lx, hy = ly, hz = lz + 1; const hl = Math.sqrt(hx * hx + hy * hy + hz * hz); hx /= hl; hy /= hl; hz /= hl;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const k = (j * size + i) * 4;
      const x = (i + 0.5 - size / 2) / px, y = (j + 0.5 - size / 2) / px;
      const r2 = x * x + y * y;
      if (r2 > 1) { d[k + 3] = 0; continue; }
      const z = Math.sqrt(1 - r2);
      // the point in the ball's own frame (m is body → table, so use its transpose)
      const bx = m[0] * x + m[3] * y + m[6] * z, by = m[1] * x + m[4] * y + m[7] * z, bz = m[2] * x + m[5] * y + m[8] * z;
      let col = base;
      if (cue) col = white;
      else if (!plain && Math.abs(bz) > 0.86) col = white;              // the number's disc
      else if (stripe && Math.abs(bx) > 0.5) col = white;               // a stripe's white ends
      const diff = 0.32 + 0.68 * Math.max(0, x * lx + y * ly + z * lz);
      const spec = Math.pow(Math.max(0, x * hx + y * hy + z * hz), 42) * 0.85;
      const rim = 1 - Math.pow(r2, 3) * 0.25;
      d[k] = Math.min(255, col[0] * diff * rim + 255 * spec);
      d[k + 1] = Math.min(255, col[1] * diff * rim + 255 * spec);
      d[k + 2] = Math.min(255, col[2] * diff * rim + 255 * spec);
      d[k + 3] = r2 > 0.94 ? 255 * (1 - (r2 - 0.94) / 0.06) : 255;     // a soft edge
    }
  }
  sp.cv.getContext('2d').putImageData(img, 0, 0);
}

function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function diamond(c, x, y, s) { c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * 0.7, y); c.lineTo(x, y + s); c.lineTo(x - s * 0.7, y); c.closePath(); c.fill(); }
