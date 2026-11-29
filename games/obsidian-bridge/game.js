// ─────────────────────────────────────────────────────────────
//  OBSIDIAN BRIDGE — Zone 6 · game 4 (the Fire King's volcano). Built in sections for review.
//
//  The Iceman has to get his ice cart across the lava chasms inside the volcano. In the workshop
//  you lay beams between the joints of a grid — ROAD for the cart to drive on, BEAM struts to hold
//  it up — on a budget, starting from the red anchors in the rock. Press GO: the bridge takes its
//  weight, the cart sets off, and every beam glows green → yellow → red as it strains. Too much
//  and it snaps. Into the lava (or stuck) is a life lost, and you are back in the workshop with
//  your bridge as you left it. Across: points for the budget left, and stars against par.
//
//  The rules live in physics.js and levels.js (pure, shared with check.mjs, test.mjs and
//  bench.mjs). This file is input, drawing, sound and points.
// ─────────────────────────────────────────────────────────────
import { runGame, roundRect, clamp } from '../../assets/js/engine.js';
import { LEVELS, FINAL_LEVEL } from './levels.js';
import { Design, BridgeSim, MATS, WHEEL_R, AXLE, HEAT, len, beamCost, inRock, maxLen, cartsOf } from './physics.js';
import { drawIceman, PAL } from '../magma-escape/art.js';
import { makeSfx, MUSIC } from './sfx.js';

const ID = 'obsidian-bridge';
const W = 480, H = 720;
const S = 30;                         // pixels per metre
const TOP = 40;                       // where y = 0 m is drawn
const BAR = 104;                      // the toolbar's height (one row) …
const BAR2 = 150;                     // … and with two rows (four materials)
const EDGE = 26;                      // keep buttons this far from the screen's side edges (iPhones swipe there)
const TAU = Math.PI * 2;
const INK = '#05050a';
const FAIL_WATCH = 1.3;               // seconds to watch the fall before the life is lost
const CLEAR_WATCH = 1.6;              // seconds to enjoy the crossing before the level ends

const X = (m) => m * S, Y = (m) => TOP + m * S;
const hash = (n) => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
const fmt = (n) => Math.round(n).toLocaleString('en-US');

const LEVEL_INFO = {
  1: 'Trace the ghost: lay ROAD across the gap, then BEAM struts down to the red anchors. Press GO!',
  2: 'Six metres: a road alone would snap. Triangles under it share the weight.',
  3: 'A pillar of rock stands in the lava. Lean your bridge on it.',
  4: 'The far cliff is higher: build a ramp the cart can climb.',
  5: 'Ten metres across. Build the triangles OVER the road: the cart drives through them.',
  6: 'ICE struts: cheap and light. Up here, far above the lava, they hold.',
  7: 'The lava is close: ice near it melts while the cart crosses. Keep ice high.',
  8: 'ROPE: long, cheap, and it only pulls. Hang the road from the ledges above.',
  9: 'Twelve metres: ropes from the ledges, and a pillar in the middle.',
  10: 'Low and long, near the lava: hang it from above, truss over the road.',
  11: 'A cart full of ice blocks: much heavier. Build a deeper truss.',
  12: 'Two carts, one close behind the other: both have to get across.',
  13: 'A deep drop and a heavy load. Hang it from the ledges.',
  14: 'Two pillars, two carts, and the second one is loaded.',
  15: 'The Fire King\'s gate: low over the lava, two loaded carts. Everything you have!',
};

runGame({
  id: ID,
  width: W, height: H,
  lives: 3,
  extend: { maxH: 900, topShare: 0 },
  finalLevel: FINAL_LEVEL,
  bonusLevels: [],
  noDaily: true,
  music: MUSIC.forge,
  levelName: 'Bridge',
  levelTitle: (level) => `Bridge ${level}`,
  clearText: 'ACROSS!',
  winTitle: 'Every chasm crossed!',
  levelInfo: (level) => `${LEVELS[level]?.name || ''}. ${LEVEL_INFO[level] || 'A wider chasm, a tighter budget.'}`,
  titleHint: 'Lay beams on the grid, press GO, and get the Iceman\'s cart across the lava. A beam that strains too hard snaps!',
  create: (shell) => new ObsidianBridge(shell),
});

class ObsidianBridge {
  constructor(s) {
    this.s = s;
    this.t = 0; this.sparks = []; this.pieces = []; this.msg = null; this.touchSeen = false;
    this.sfx = makeSfx(s.sound);
    this.layout();
    s.canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && !this.touchSeen) { this.touchSeen = true; this.layout(); } });
    // keyboard shortcuts (the engine sends only arrows, Space and Enter): 1/2 the materials, E erase, Z undo
    addEventListener('keydown', (e) => {
      if (this.s.state !== 'playing' || e.target instanceof HTMLInputElement) return;
      const k = { Digit1: 'road', Digit2: 'beam', Digit3: 'ice', Digit4: 'rope', KeyE: 'erase' }[e.code];
      if (k && this.tools.includes(k)) { this.pickTool(k); e.preventDefault(); }
      if (e.code === 'KeyZ' || e.code === 'Backspace') { this.undo(); e.preventDefault(); }
    });
    this.startLevel(1, false);
  }

  startLevel(level) {
    this.level = level; this.L = LEVELS[Math.min(level, FINAL_LEVEL)];
    this.design = new Design(this.L); this.history = [];
    this.tools = [...this.L.mats, 'erase'];
    this.tool = this.L.mats[0];
    this.mode = 'build'; this.sim = null; this.drag = null; this.sel = null; this.hover = null;
    this.par = this.L.ours.reduce((s, b) => s + beamCost(b.a, b.b, b.mat), 0);
    this.sparks = []; this.pieces = []; this.msg = null; this.watch = 0; this.rollT = 0; this.creakT = 0;
    this.tries = 0; this.lastBroken = [];
    this.layout();
  }
  reset() { this.threeStars = 0; }
  onLifeLost() { this.toBuild(); if (this.lastBroken.length) this.say('The beams that broke are marked in red'); }
  toBuild() { this.mode = 'build'; this.sim = null; this.drag = null; this.pieces = []; this.watch = 0; }

  // ── Layout ───────────────────────────────────────────────────
  touchUI() { return this.s.coarse || this.touchSeen; }
  layout() {
    const band = this.s.bands?.bottom || 0, bottom = H + band, tools = this.tools || ['road', 'beam', 'erase'], gap = 8, btn = {};
    if (tools.length <= 3) {                              // one row: the materials, ERASE, UNDO, GO
      const y = bottom - BAR + 14, h = BAR - 30, n = tools.length + 2, goW = 104, w = (W - 2 * EDGE - goW - gap * (n - 1)) / (n - 1);
      let x = EDGE;
      for (const k of [...tools, 'undo']) { btn[k] = { x, y, w, h }; x += w + gap; }
      btn.go = { x: W - EDGE - goW, y, w: goW, h };
      this.barY = bottom - BAR;
    } else {                                              // two rows: the materials and ERASE; then UNDO and GO
      const y = bottom - BAR2 + 12, h = 58, w = (W - 2 * EDGE - gap * (tools.length - 1)) / tools.length;
      tools.forEach((k, i) => { btn[k] = { x: EDGE + i * (w + gap), y, w, h }; });
      const y2 = y + h + 8, h2 = 52;
      btn.undo = { x: EDGE, y: y2, w: 130, h: h2 };
      btn.go = { x: W - EDGE - 170, y: y2, w: 170, h: h2 };
      this.barY = bottom - BAR2;
    }
    this.btn = btn;
  }
  onBandsChange() { this.layout(); }
  hit(x, y) { for (const [k, b] of Object.entries(this.btn)) if (x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 6 && y <= b.y + b.h + 6) return k; return null; }
  /** The grid point under a screen point (or null if it is off the building area). */
  gridAt(x, y) {
    const mx = x / S, my = (y - TOP) / S, gx = Math.round(mx), gy = Math.round(my);
    if (gx < 0 || gx > this.L.w || gy < 0 || gy > this.L.lava || y > this.barY) return null;
    return [gx, gy];
  }

  // ── Input ────────────────────────────────────────────────────
  onAction(a, x, y) {
    if (a === 'action') { this.mode === 'build' ? this.go() : this.mode === 'run' ? this.stop() : null; return; }
    if (a === 'press') this.press(x, y);
    else if (a === 'release') this.release(x, y);
    // (swipes and arrow keys are not used: dragging builds)
  }
  onPointerMove(x, y, down) {
    this.hover = this.gridAt(x, y);
    if (this.drag && down) { const p = this.gridAt(x, y); if (p) { this.drag.b = p; if (p[0] !== this.drag.a[0] || p[1] !== this.drag.a[1]) this.drag.moved = true; } }
  }
  press(x, y) {
    const b = this.hit(x, y);
    if (b) {
      if (b === 'go') { this.mode === 'build' ? this.go() : this.mode === 'run' ? this.stop() : null; return; }
      if (this.mode !== 'build') return;
      if (b === 'undo') this.undo(); else this.pickTool(b);
      return;
    }
    if (this.mode !== 'build') return;
    const p = this.gridAt(x, y);
    if (!p) return;
    if (this.tool === 'erase') {
      const i = this.design.nearest([x / S, (y - TOP) / S], 0.45);
      if (i >= 0) { this.save(); this.design.remove(i); this.sfx.erase(); } else this.say('Tap a beam to take it away');
      return;
    }
    if (this.design.hasJoint(p)) { this.drag = { a: p, b: p, moved: false }; return; }
    if (this.sel) { this.lay(this.sel, p); return; }
    this.say('Start from a joint or a red anchor');
    this.sfx.refuse();
  }
  release(x, y) {
    const d = this.drag; this.drag = null;
    if (!d || this.mode !== 'build') return;
    const p = this.gridAt(x, y) || d.b;
    if (d.moved && (p[0] !== d.a[0] || p[1] !== d.a[1])) { this.lay(d.a, p); return; }
    // a tap on a joint: the start of a beam (tap the end next), or the end of one from the joint picked before
    if (this.sel && (this.sel[0] !== d.a[0] || this.sel[1] !== d.a[1])) { this.lay(this.sel, d.a); return; }
    if (this.sel && this.sel[0] === d.a[0] && this.sel[1] === d.a[1]) { this.sel = null; return; }
    this.sel = d.a; this.sfx.pick();
  }
  lay(a, b) {
    const c = this.design.check(a, b, this.tool);
    if (!c.ok) { this.say(REFUSED[c.why] || c.why); this.sfx.refuse(); return false; }
    this.save(); this.design.place(a, b, this.tool);
    this.sel = b;                                          // carry on from the end just made
    this.sfx.place(this.tool === 'road');
    return true;
  }
  pickTool(k) { if (this.tools.includes(k)) { this.tool = k; this.sel = null; this.sfx.pick(); } }
  save() { this.history.push(this.design.clone()); if (this.history.length > 200) this.history.shift(); }
  undo() { if (this.mode !== 'build') return; const d = this.history.pop(); if (d) { this.design = d; this.sel = null; this.sfx.erase(); } }
  say(text) { this.msg = { text, t: 1.8 }; }
  go() {
    if (this.mode !== 'build') return;
    if (!this.design.beams.length) { this.say('Build a bridge first!'); this.sfx.refuse(); return; }
    this.sim = new BridgeSim(this.L, this.design);
    this.mode = 'run'; this.sel = null; this.drag = null; this.pieces = []; this.rollT = 0; this.tries++;
  }
  stop() { if (this.mode === 'run') { this.toBuild(); this.sfx.erase(); } }

  // ── Play ─────────────────────────────────────────────────────
  update(dt) {
    const s = this.s, L = this.level;
    this.t += dt;
    if (this.msg && (this.msg.t -= dt) <= 0) this.msg = null;
    for (const q of this.sparks) { q.vy += 30 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
    this.sparks = this.sparks.filter((q) => q.life > 0);
    for (const q of this.pieces) { q.vy += 10 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt; }
    this.pieces = this.pieces.filter((q) => q.y < this.L.lava + 1);
    if (this.mode === 'build') return;
    if (this.mode === 'fail') { if ((this.watch -= dt) <= 0) { this.mode = 'gone'; s.hurt(); } this.sim.step(dt); return; }
    if (this.mode === 'done') { if ((this.watch -= dt) <= 0) { this.mode = 'gone'; s.completeLevel(); } return; }
    if (this.mode !== 'run') return;
    const sim = this.sim;
    for (const e of sim.step(dt)) {
      if (e.type === 'go') this.sfx.go();
      else if (e.type === 'snap') this.snapped(e);
      else if (e.type === 'across') this.across();
      else if (e.type === 'splash' || e.type === 'stuck' || e.type === 'timeout') {
        this.mode = 'fail'; this.watch = FAIL_WATCH; s.resetCombo();
        this.lastBroken = sim.beams.map((b, i) => (b.broken ? this.design.beams[i] : null)).filter(Boolean).map((b) => ({ a: [...b.a], b: [...b.b] }));
        if (e.type === 'splash') { this.sfx.splash(); this.burst(e.x, this.L.lava, 40, ['#fde047', '#fb923c', '#ef4444']); s.fx.shake(8, 0.4); }
        else this.sfx.stuck();
        this.say(e.type === 'splash' ? 'INTO THE LAVA!' : e.type === 'stuck' ? 'STUCK!' : 'TOO SLOW!');
      }
    }
    // sounds while it crosses: the wheels on the slabs, and a creak when something is close to snapping
    if (sim.state === 'cross' && (this.rollT -= dt) <= 0) { this.rollT = 0.16; this.sfx.roll(clamp(sim.progress(), 0, 1)); }
    const worst = sim.beams.reduce((m, b) => (b.broken ? m : Math.max(m, b.strain)), 0);
    if (worst > 0.8 && (this.creakT -= dt) <= 0) { this.creakT = 0.5; this.sfx.creak((worst - 0.8) / 0.2); }
  }
  snapped(e) {
    const b = e.b, J = this.sim.joints, p = J[b.i], q = J[b.j];
    this.sfx.snap(); this.s.fx.shake(5, 0.2);
    this.burst(e.x, e.y, 14, ['#e9d5ff', '#a78bfa', '#ffffff']);
    // the two halves fall into the lava
    const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
    for (const [ax, ay] of [[p.x, p.y], [q.x, q.y]]) this.pieces.push({ x: (ax + mx) / 2, y: (ay + my) / 2, l: b.l / 2, a: Math.atan2(q.y - p.y, q.x - p.x), vx: (ax - mx) * 0.8, vy: -0.5, va: (ax < mx ? -1 : 1) * 2.5, mat: b.mat });
  }
  across() {
    const s = this.s, L = this.level, cost = this.design.cost(), left = this.L.budget - cost;
    const stars = cost <= this.par ? 3 : cost <= this.par * 1.25 ? 2 : 1;
    this.mode = 'done'; this.watch = CLEAR_WATCH; this.stars = stars;
    s.award(Math.round((200 + left / 5) * L), W / 2, 260, { color: '#86efac', size: 24 });
    if (stars === 3) { s.award(100 * L, W / 2, 300, { color: '#fde047', size: 22 }); s.unlock('thrifty'); if ((this.threeStars = (this.threeStars || 0) + 1) >= 5) s.unlock('master'); }
    if (this.tries === 1 && L >= 2) s.unlock('firsttry');
    if (this.design.beams.filter((b) => b.mat === 'rope').length >= 6) s.unlock('ropewalker');
    s.fx.text(W / 2, 200, '★'.repeat(stars) + '☆'.repeat(3 - stars), { color: '#fde047', size: 36, life: 1.6 });
    this.sfx.stars(stars);
    s.unlock('first');
    this.sfx.across(); s.fx.flash('#fef3c7', 0.15);
    const c = this.sim.cartAt(0); this.burst(c.x, c.y - 1, 30, ['#bae6fd', '#ffffff', '#fde047']);
    if (L >= FINAL_LEVEL) s.unlock('crossed');
  }
  burst(x, y, n, cols) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 2 + Math.random() * 6; this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, life: 0.5 + Math.random() * 0.6, col: cols[i % cols.length] }); }
  }
  idle(dt) { this.t += dt; }

  // ── Drawing ──────────────────────────────────────────────────
  render(ctx) {
    const band = this.s.bands?.bottom || 0, bottom = H + band, Lv = this.L;
    this.drawBack(ctx, bottom);
    this.drawRock(ctx);
    if (this.mode === 'build') { this.drawGrid(ctx); if (Lv.mats.includes('ice')) this.drawHeat(ctx); }
    this.drawFlag(ctx);
    if (this.mode === 'build' && Lv.ghost) this.drawGhost(ctx);
    // the bridge: struts behind, roads in front
    if (this.sim) this.drawSimBridge(ctx); else this.drawDesign(ctx);
    for (const q of this.pieces) this.drawPiece(ctx, q);
    this.drawAnchors(ctx);
    this.drawCart(ctx);
    this.drawLava(ctx, bottom);
    for (const q of this.sparks) { ctx.globalAlpha = clamp(q.life * 2, 0, 1); ctx.fillStyle = q.col; ctx.fillRect(X(q.x) - 2, Y(q.y) - 2, 4, 4); }
    ctx.globalAlpha = 1;
    if (this.mode === 'build') this.drawBuildHints(ctx);
    this.drawHud(ctx);
    this.drawBar(ctx, bottom);
  }
  drawBack(ctx, bottom) {
    let g = ctx.createLinearGradient(0, 0, 0, bottom);
    g.addColorStop(0, '#12060a'); g.addColorStop(0.55, '#3b0d0c'); g.addColorStop(1, '#7c1d0b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, bottom);
    // the far wall of the volcano, and the glow of the lava on it
    ctx.fillStyle = '#1f0a0b';
    ctx.beginPath(); ctx.moveTo(0, Y(6));
    for (let x = 0; x <= W; x += 24) ctx.lineTo(x, Y(5.2 + 1.4 * hash(Math.floor(x / 24) + 7) + Math.sin(x * 0.02) * 0.8));
    ctx.lineTo(W, bottom); ctx.lineTo(0, bottom); ctx.closePath(); ctx.fill();
    g = ctx.createLinearGradient(0, Y(9), 0, Y(this.L.lava));
    g.addColorStop(0, 'rgba(249,115,22,0)'); g.addColorStop(1, 'rgba(249,115,22,0.35)');
    ctx.fillStyle = g; ctx.fillRect(0, Y(9), W, Y(this.L.lava) - Y(9));
    // embers drifting up
    for (let i = 0; i < 26; i++) {
      const a = hash(i * 13 + 1), b = hash(i * 7 + 5), y = Y(this.L.lava) - ((this.t * (14 + b * 20) + a * 600) % 520);
      ctx.globalAlpha = 0.35 + 0.4 * b; ctx.fillStyle = i % 3 ? '#fb923c' : '#fde047';
      ctx.fillRect(a * W + Math.sin(this.t + i) * 6, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  drawRock(ctx) {
    for (const poly of this.L.rock) {
      ctx.beginPath(); poly.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.closePath();
      const top = Math.min(...poly.map((p) => p[1])), g = ctx.createLinearGradient(0, Y(top), 0, Y(top + 8));
      g.addColorStop(0, '#3a3440'); g.addColorStop(1, '#16131a');
      ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      // the lit top edge
      ctx.strokeStyle = '#6b6275'; ctx.lineWidth = 2;
      for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (a[1] === top && b[1] === top) { ctx.beginPath(); ctx.moveTo(X(a[0]), Y(top) + 2); ctx.lineTo(X(b[0]), Y(top) + 2); ctx.stroke(); } }
      // cracks glowing with lava
      ctx.strokeStyle = 'rgba(249,115,22,0.55)'; ctx.lineWidth = 1.5;
      const xs = poly.map((p) => p[0]), x0 = Math.max(0, Math.min(...xs)), x1 = Math.min(this.L.w, Math.max(...xs));
      for (let k = 0; k < 3; k++) {
        const cx = x0 + (x1 - x0) * (0.2 + 0.3 * k) , cy = top + 2 + k * 1.7;
        if (cx < 0.3 || cx > this.L.w - 0.3) continue;
        ctx.beginPath(); ctx.moveTo(X(cx), Y(cy)); ctx.lineTo(X(cx + 0.4), Y(cy + 0.6)); ctx.lineTo(X(cx + 0.1), Y(cy + 1.3)); ctx.stroke();
      }
    }
  }
  drawGrid(ctx) {
    ctx.fillStyle = 'rgba(255,237,213,0.16)';
    for (let x = 0; x <= this.L.w; x++) for (let y = 1; y < this.L.lava; y++) if (!inRock(this.L, x, y)) ctx.fillRect(X(x) - 1.5, Y(y) - 1.5, 3, 3);
  }
  /** Where ice melts: a shimmer over the lava, HEAT metres deep, across the chasm. */
  drawHeat(ctx) {
    const L = this.L, x0 = X(L.rock[0][1][0]), x1 = X(L.rock[1][0][0]), y0 = Y(L.lava - HEAT), y1 = Y(L.lava), g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, 'rgba(251,146,60,0)'); g.addColorStop(1, 'rgba(251,146,60,0.32)');
    ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
    ctx.strokeStyle = 'rgba(253,186,116,0.5)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 5]);
    ctx.beginPath(); for (let x = x0; x <= x1; x += 8) ctx.lineTo(x, y0 + Math.sin(x * 0.06 + this.t * 2) * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillStyle = 'rgba(254,215,170,0.9)';
    ctx.fillText('🔥 ice melts down here', (x0 + x1) / 2, y1 - 10);
  }
  drawGhost(ctx) {
    ctx.setLineDash([7, 5]); ctx.lineCap = 'butt';
    const pulse = 0.55 + 0.25 * Math.sin(this.t * 3);
    for (const b of this.L.ours) {
      if (this.design.find(b.a, b.b) >= 0) continue;
      ctx.lineWidth = b.mat === 'road' ? 5 : 3.5;
      ctx.strokeStyle = b.mat === 'road' ? `rgba(186,230,253,${pulse})` : `rgba(253,230,138,${pulse})`;
      ctx.beginPath(); ctx.moveTo(X(b.a[0]), Y(b.a[1])); ctx.lineTo(X(b.b[0]), Y(b.b[1])); ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  /** A beam from (x1,y1) to (x2,y2) in metres, its material's look, tinted by strain (null: as built). */
  drawBeam(ctx, x1, y1, x2, y2, mat, strain, melt = 0, slack = false) {
    if (mat === 'rope') return this.drawRope(ctx, x1, y1, x2, y2, strain, slack);
    if (mat === 'ice') return this.drawIce(ctx, x1, y1, x2, y2, strain, melt);
    const road = mat === 'road', w = road ? 8 : 5, ax = X(x1), ay = Y(y1), bx = X(x2), by = Y(y2);
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = w + 4; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    let col = road ? '#2b2236' : '#3b3047';
    if (strain != null) col = strainColour(strain);
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    // obsidian gloss
    ctx.strokeStyle = strain != null ? 'rgba(255,255,255,0.35)' : road ? 'rgba(196,181,253,0.55)' : 'rgba(196,181,253,0.35)';
    ctx.lineWidth = road ? 2 : 1.4; const nx = -(by - ay), ny = bx - ax, nl = Math.hypot(nx, ny) || 1, o = (w / 2 - 1.5) * (ny / nl < 0 ? 1 : -1);
    ctx.beginPath(); ctx.moveTo(ax + (nx / nl) * o, ay + (ny / nl) * o); ctx.lineTo(bx + (nx / nl) * o, by + (ny / nl) * o); ctx.stroke();
  }
  /** An ice strut: pale and glassy, thinner and orange as it melts. */
  drawIce(ctx, x1, y1, x2, y2, strain, melt) {
    const ax = X(x1), ay = Y(y1), bx = X(x2), by = Y(y2), w = 6 * (1 - 0.45 * melt);
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = w + 3.5; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = strain != null ? strainColour(strain) : melt > 0 ? mixCol([165, 243, 252], [251, 146, 60], melt) : '#a5f3fc';
    ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = `rgba(240,253,255,${0.85 - 0.6 * melt})`; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(ax, ay - w * 0.2); ctx.lineTo(bx, by - w * 0.2); ctx.stroke();
    if (strain != null) { ctx.strokeStyle = 'rgba(207,250,254,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(ax, ay + w * 0.25); ctx.lineTo(bx, by + w * 0.25); ctx.stroke(); }
  }
  /** A rope: thin and tan; slack, it sags. */
  drawRope(ctx, x1, y1, x2, y2, strain, slack) {
    const ax = X(x1), ay = Y(y1), bx = X(x2), by = Y(y2), sag = slack ? 10 : 0;
    const path = () => { ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + sag, bx, by); };
    ctx.lineCap = 'round';
    path(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
    path(); ctx.strokeStyle = strain != null && !slack ? strainColour(strain) : '#d6a76c'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.setLineDash([2, 4]); path(); ctx.strokeStyle = 'rgba(92,52,20,0.7)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]);
  }
  drawDesign(ctx) {
    const d = this.design;

    for (const pass of ['beam', 'road']) for (const b of d.beams) if ((b.mat === 'road') === (pass === 'road')) this.drawBeam(ctx, b.a[0], b.a[1], b.b[0], b.b[1], b.mat, null);
    // the beams that broke last time, marked in red until you change them
    for (const q of this.lastBroken) {
      if (d.find(q.a, q.b) < 0) continue;
      const k = 0.55 + 0.35 * Math.sin(this.t * 6), mx = X((q.a[0] + q.b[0]) / 2), my = Y((q.a[1] + q.b[1]) / 2);
      ctx.strokeStyle = `rgba(239,68,68,${k})`; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(X(q.a[0]), Y(q.a[1])); ctx.lineTo(X(q.b[0]), Y(q.b[1])); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#ef4444'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(mx, my, 8, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(mx - 3.5, my - 3.5); ctx.lineTo(mx + 3.5, my + 3.5); ctx.moveTo(mx + 3.5, my - 3.5); ctx.lineTo(mx - 3.5, my + 3.5); ctx.stroke();
    }
    const seen = new Set();
    for (const b of d.beams) for (const p of [b.a, b.b]) { const k = p.join(); if (seen.has(k) || d.isAnchor(p)) continue; seen.add(k); this.drawJoint(ctx, p[0], p[1], this.sel && p[0] === this.sel[0] && p[1] === this.sel[1]); }
  }
  drawSimBridge(ctx) {
    const sim = this.sim, J = sim.joints;
    for (const pass of ['beam', 'road']) for (const b of sim.beams) if (!b.broken && (b.mat === 'road') === (pass === 'road')) this.drawBeam(ctx, J[b.i].x, J[b.i].y, J[b.j].x, J[b.j].y, b.mat, b.strain, b.melt, b.slack);
    // drips off melting ice
    for (const b of sim.beams) if (!b.broken && b.melt > 0.05 && Math.random() < 0.08) { const k = Math.random(); this.sparks.push({ x: J[b.i].x + (J[b.j].x - J[b.i].x) * k, y: J[b.i].y + (J[b.j].y - J[b.i].y) * k, vx: 0, vy: 0.5, life: 0.6, col: '#a5f3fc' }); }
    for (const q of J) if (!q.anchor) this.drawJoint(ctx, q.x, q.y, false);
  }
  drawPiece(ctx, q) {
    const dx = Math.cos(q.a) * q.l / 2, dy = Math.sin(q.a) * q.l / 2;
    this.drawBeam(ctx, q.x - dx, q.y - dy, q.x + dx, q.y + dy, q.mat, q.mat === 'ice' || q.mat === 'rope' ? null : 1.2, q.mat === 'ice' ? 1 : 0);
  }
  drawJoint(ctx, x, y, picked) {
    ctx.fillStyle = picked ? '#fde047' : '#d6d3d1'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(X(x), Y(y), picked ? 6 : 4.5, 0, TAU); ctx.fill(); ctx.stroke();
  }
  drawAnchors(ctx) {
    for (const [x, y] of this.L.anchors) {
      ctx.fillStyle = '#dc2626'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(X(x), Y(y), 7, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fecaca'; ctx.beginPath(); ctx.arc(X(x) - 2, Y(y) - 2, 2.2, 0, TAU); ctx.fill();
      if (this.sel && this.sel[0] === x && this.sel[1] === y) { ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X(x), Y(y), 11, 0, TAU); ctx.stroke(); }
    }
  }
  drawFlag(ctx) {
    const x = X(this.L.flagX + 1.2), top = this.L.rock[1][0][1], y = Y(top);
    ctx.strokeStyle = '#e7e5e4'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 54); ctx.stroke();
    const wave = Math.sin(this.t * 4) * 4;
    ctx.fillStyle = '#7dd3fc'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, y - 54); ctx.quadraticCurveTo(x + 18, y - 50 + wave, x + 34, y - 46); ctx.lineTo(x, y - 34); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  /** The carts: the Iceman's ice cart first, and a wagon of ice blocks behind on the levels that send one. */
  drawCart(ctx) {
    if (this.mode === 'gone' && this.sim && this.sim.state === 'fail') return;
    const L = this.L, list = cartsOf(L);
    list.forEach((info, k) => {
      let cx, cy, tilt = 0, wheels;
      if (this.sim) { const c = this.sim.cartAt(k); cx = c.x; cy = c.y; tilt = c.tilt; wheels = this.sim.carts[k].wheels; }
      else { const y = L.startY - WHEEL_R; cx = info.x + AXLE / 2; cy = y; wheels = [{ x: info.x, y }, { x: info.x + AXLE, y }]; }
      this.drawOneCart(ctx, cx, cy, tilt, wheels, info);
    });
  }
  drawOneCart(ctx, cx, cy, tilt, wheels, info) {
    const gold = this.s.gold, pal = gold ? PAL.gold : PAL.ice;
    ctx.save(); ctx.translate(X(cx), Y(cy)); ctx.rotate(tilt);
    const w = X(AXLE) + 18, h = 22;
    // the load: ice blocks piled up
    if (info.load) {
      const blocks = info.driver ? [[-w / 2 + 8, -h - 14], [-w / 2 + 22, -h - 14]] : [[-w / 2 + 6, -h - 14], [-w / 2 + 21, -h - 14], [-w / 2 + 36, -h - 14], [-w / 2 + 13, -h - 27], [-w / 2 + 28, -h - 27]];
      for (const [bx, by] of blocks) { ctx.fillStyle = '#cffafe'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.fillRect(bx, by, 14, 14); ctx.strokeRect(bx, by, 14, 14); ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(bx + 2, by + 2, 5, 3); }
    }
    // the Iceman, sitting up in the first cart (behind his load, if it has one)
    if (info.driver) drawIceman(ctx, { x: info.load ? 10 : -2, y: -12, k: 0.8, stage: 3, face: 1, mode: 'idle', phase: 0, t: this.t, slash: null, hurt: 0, blinkOut: false, heat: 0, land: 0 }, pal, null);
    // the cart: a box of ice
    ctx.fillStyle = gold && info.driver ? 'rgba(253,224,71,0.85)' : 'rgba(186,230,253,0.85)'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
    roundRect(ctx, -w / 2, -h - 2, w, h, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = gold && info.driver ? 'rgba(255,251,235,0.7)' : 'rgba(255,255,255,0.65)'; ctx.fillRect(-w / 2 + 5, -h + 2, w - 10, 3);
    ctx.strokeStyle = gold && info.driver ? '#b7791f' : '#38bdf8'; ctx.lineWidth = 1.5; for (const k of [-0.25, 0.1, 0.35]) { ctx.beginPath(); ctx.moveTo(w * k, -h); ctx.lineTo(w * k + 4, -6); ctx.stroke(); }
    ctx.restore();
    // the wheels
    for (const q of wheels) {
      ctx.fillStyle = '#1c1917'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), WHEEL_R * S, 0, TAU); ctx.fill(); ctx.stroke();
      const a = (q.x / WHEEL_R) % TAU;
      ctx.strokeStyle = gold && info.driver ? '#fcd34d' : '#7dd3fc'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(X(q.x), Y(q.y)); ctx.lineTo(X(q.x) + Math.cos(a) * WHEEL_R * S * 0.8, Y(q.y) + Math.sin(a) * WHEEL_R * S * 0.8); ctx.stroke();
    }
  }
  drawLava(ctx, bottom) {
    const y0 = Y(this.L.lava);
    const g = ctx.createLinearGradient(0, y0, 0, bottom);
    g.addColorStop(0, '#fde047'); g.addColorStop(0.15, '#f97316'); g.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, bottom);
    for (let x = 0; x <= W; x += 12) ctx.lineTo(x, y0 + Math.sin(x * 0.05 + this.t * 2) * 2 + Math.sin(x * 0.13 - this.t * 3) * 1.2);
    ctx.lineTo(W, bottom); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(254,240,138,0.8)';
    for (let i = 0; i < 6; i++) { const k = (this.t * 0.6 + hash(i * 3 + 1)) % 1, x = hash(i * 11 + 2) * W; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(x, y0 + 3 - k * 6, 2 + k * 4, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  drawBuildHints(ctx) {
    // the beam being dragged, or the joint picked and where the pointer is
    const from = this.drag ? this.drag.a : this.sel, to = this.drag ? this.drag.b : this.hover;
    if (!from) return;
    ctx.strokeStyle = 'rgba(253,230,138,0.25)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(from[0]), Y(from[1]), maxLen(this.tool === 'erase' ? 'beam' : this.tool) * S, 0, TAU); ctx.stroke();
    if (!to || (to[0] === from[0] && to[1] === from[1])) return;
    const c = this.design.check(from, to, this.tool === 'erase' ? 'beam' : this.tool);
    ctx.globalAlpha = 0.85; this.drawBeam(ctx, from[0], from[1], to[0], to[1], this.tool, null); ctx.globalAlpha = 1;
    ctx.strokeStyle = c.ok ? '#86efac' : '#f87171'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(X(from[0]), Y(from[1])); ctx.lineTo(X(to[0]), Y(to[1])); ctx.stroke(); ctx.setLineDash([]);
    const mx = (X(from[0]) + X(to[0])) / 2, my = (Y(from[1]) + Y(to[1])) / 2 - 14;
    const text = c.ok ? `$${fmt(beamCost(from, to, this.tool))} · ${len(from, to).toFixed(1)} m` : c.why === 'too long' ? `Too long: ${this.tool === 'rope' ? '4.5' : '2.2'} m at most` : REFUSED[c.why] || c.why;
    ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; const tw = ctx.measureText(text).width + 12; roundRect(ctx, mx - tw / 2, my - 10, tw, 20, 8); ctx.fill();
    ctx.fillStyle = c.ok ? '#dcfce7' : '#fecaca'; ctx.fillText(text, mx, my);
  }
  drawHud(ctx) {
    const d = this.design, cost = d.cost(), Lv = this.L;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(15,5,8,0.65)'; roundRect(ctx, 10, 8, W - 20, 30, 10); ctx.fill();
    ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#fed7aa';
    ctx.fillText(`${this.level} · ${Lv.name}`, 20, 23);
    // the budget: spent of the whole, with par marked
    const bx = 200, bw = W - 30 - bx, k = clamp(cost / Lv.budget, 0, 1), pk = clamp(this.par / Lv.budget, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; roundRect(ctx, bx, 17, bw, 12, 6); ctx.fill();
    ctx.fillStyle = cost <= this.par ? '#86efac' : cost <= this.par * 1.25 ? '#fde047' : '#fb923c'; roundRect(ctx, bx, 17, Math.max(6, bw * k), 12, 6); ctx.fill();
    ctx.fillStyle = '#fde047'; ctx.fillRect(bx + bw * pk - 1, 13, 2, 20);
    ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff';
    ctx.fillText(`$${fmt(cost)} / $${fmt(Lv.budget)}`, bx + bw - 4, 23);
    if (this.msg) {
      ctx.font = '800 18px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.globalAlpha = clamp(this.msg.t * 2, 0, 1);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.strokeText(this.msg.text, W / 2, 70); ctx.fillStyle = '#fef3c7'; ctx.fillText(this.msg.text, W / 2, 70);
      ctx.globalAlpha = 1;
    }
    if (this.mode === 'run' && this.sim) {
      ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(254,243,199,0.8)';
      ctx.fillText(this.sim.state === 'settle' ? 'Taking the weight…' : 'Crossing…', W / 2, 52);
    }
  }
  drawBar(ctx, bottom) {
    const y = this.barY;
    ctx.fillStyle = 'rgba(12,6,10,0.92)'; ctx.fillRect(0, y, W, bottom - y);
    ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    const build = this.mode === 'build';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [k, b] of Object.entries(this.btn)) {
      const on = k === this.tool, isGo = k === 'go';
      ctx.globalAlpha = !build && !isGo ? 0.35 : 1;
      ctx.fillStyle = isGo ? (build ? '#16a34a' : '#b91c1c') : on ? '#9a3412' : 'rgba(68,24,16,0.9)';
      roundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
      ctx.strokeStyle = on || isGo ? '#fdba74' : '#57301f'; ctx.lineWidth = 2; ctx.stroke();
      if (MATS[k]) {                                    // a swatch of the material
        const sy = b.y + b.h * 0.34;
        this.drawBeam(ctx, (b.x + 12) / S, (sy - TOP) / S, (b.x + b.w - 12) / S, (sy - TOP) / S, k, null);
        ctx.fillStyle = '#ffffff'; ctx.font = '800 12px system-ui, sans-serif'; ctx.fillText(MATS[k].name, b.x + b.w / 2, b.y + b.h * 0.66);
        ctx.fillStyle = '#fdba74'; ctx.font = '700 10px system-ui, sans-serif'; ctx.fillText(`$${MATS[k].cost}/m`, b.x + b.w / 2, b.y + b.h * 0.86);
      } else {
        ctx.fillStyle = '#ffffff'; ctx.font = `800 ${isGo ? 20 : 13}px system-ui, sans-serif`;
        ctx.fillText(isGo ? (build ? '▶ GO' : '■ STOP') : k === 'undo' ? '↶ UNDO' : '✖ ERASE', b.x + b.w / 2, b.y + b.h / 2);
      }
    }
    ctx.globalAlpha = 1;
    if (!this.touchUI() && build && bottom - y > BAR - 4) {
      ctx.font = '600 10px system-ui, sans-serif'; ctx.fillStyle = 'rgba(254,215,170,0.55)'; ctx.textAlign = 'center';
      ctx.fillText('Drag from a joint to lay a beam · 1/2 material · E erase · Z undo · Space GO', W / 2, y + 8);
    }
  }
}

const REFUSED = {
  'too long': 'Too long',
  'too short': 'Too short',
  'off the grid': 'Off the grid',
  'out of reach': 'Out of reach',
  'start from a joint': 'Start from a joint or a red anchor',
  'in the rock': 'Not inside the rock',
  'through the rock': 'Not through the rock',
  'already there': 'Already built',
  'over budget': 'Over budget!',
  'not on this level': 'Not on this level',
};

/** Green → yellow → red as a beam takes more of what it can bear. */
function strainColour(k) {
  const t = clamp(k, 0, 1.2);
  if (t < 0.5) return mixCol([74, 222, 128], [250, 204, 21], t / 0.5);
  if (t < 1) return mixCol([250, 204, 21], [239, 68, 68], (t - 0.5) / 0.5);
  return '#7f1d1d';
}
const mixCol = (a, b, t) => `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
