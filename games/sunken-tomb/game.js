// ─────────────────────────────────────────────────────────────
//  SUNKEN TOMB — Zone 6 · game 5 (a tomb under the desert). Built in sections for review.
//
//  The Iceman has fallen into a tomb buried under the sand, and it is flooding. Chamber by chamber,
//  move by move: push the stone blocks onto the pressure plates to open the doors, and reach the
//  stairs up. Water next to him freezes; ice is slippery, for him and for the stones; a stone
//  pushed into water sinks and fills it. UNDO and RESTART are free; escape in par moves for three
//  stars. Deeper down the tomb keeps a beat: every third move the spikes rise, the darts fly and
//  the springs flood; a loose flagstone sets a boulder rolling. Caught by a trap, he loses a life
//  and steps back to just before that move. At the bottom, sunlight: turn the mirrors to lead a
//  sunbeam onto the crystal that opens the light door; anything in the beam casts a shadow, and the
//  light melts the ice it crosses.
//
//  The rules live in rules.js and rooms.js (pure, shared with check.mjs, test.mjs and bench.mjs).
//  This file is input, animation, drawing, sound and points.
// ─────────────────────────────────────────────────────────────
import { runGame, roundRect, clamp } from '../../assets/js/engine.js';
import { ROOMS, FINAL_ROOM } from './rooms.js';
import { startState, move, doorOpen, dartPath, spikesUp, toBeat, traceBeams, BEAT, DIRS, DIR_NAMES, WALL, WATER, ICE, STAIRS, SUNK, SPIKES, TRIP, SPRING, DART_L, DART_R, WINDOW, CRYSTAL, MIRROR_A, MIRROR_B } from './rules.js';
import { drawIceman, PAL } from '../magma-escape/art.js';
import { makeSfx, tuneFor } from './sfx.js';

const ID = 'sunken-tomb';
const W = 480, H = 720;
const TOP = 64;                       // where the chamber may start (under the HUD)
const HINT_H = 54;                    // room under the chamber for its hint
const MAX_T = 56;                     // the biggest a tile is drawn
const PAD_H = 196;                    // the controls at the bottom
const EDGE = 26;                      // keep buttons this far from the screen's side edges
const STEP_T = 0.085;                 // seconds a tile of movement takes to show
const CAUGHT_T = 0.6;                 // seconds to see the trap before the life is lost
const TAU = Math.PI * 2;
const INK = '#05050a';
const GEMS = { a: '#f97316', b: '#38bdf8', c: '#4ade80', x: '#fde047' };
const SOLID = (t) => t === WALL || t === DART_L || t === DART_R || t === WINDOW || t === CRYSTAL;
let tune = tuneFor(1);                // the tune of the chamber in play (sfx.js): tomb, traps, sunlight
const hash = (n) => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };

runGame({
  id: ID,
  width: W, height: H,
  lives: 3,
  extend: { maxH: 900, topShare: 0 },
  finalLevel: FINAL_ROOM,
  bonusLevels: [],
  noDaily: true,
  get music() { return tune; },       // (the engine re-applies this after a pause, so it follows the chamber's tune)
  checkpoints: (max) => Array.from({ length: Math.max(1, Math.min(max, FINAL_ROOM)) }, (_, k) => k + 1),   // start from any chamber reached
  levelName: 'Chamber',
  levelTitle: (level) => `Chamber ${level}`,
  clearText: 'ESCAPED!',
  winTitle: 'Out of the tomb!',
  levelInfo: (level) => `${ROOMS[level]?.name || ''}. ${ROOMS[level]?.hint || ''}`,
  titleHint: 'Push the stones onto the plates, freeze the water, slide on the ice, mind the traps and lead the sunlight to the crystals, and find the stairs. UNDO and RESTART are free.',
  create: (shell) => new SunkenTomb(shell),
});

class SunkenTomb {
  constructor(s) {
    this.s = s; this.t = 0; this.fx = []; this.queue = []; this.touchSeen = false;
    this.sfx = makeSfx(s.sound);
    s.canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && !this.touchSeen) { this.touchSeen = true; this.layout(); } });
    addEventListener('keydown', (e) => {
      if (this.s.state !== 'playing' || e.target instanceof HTMLInputElement) return;
      if (e.code === 'KeyZ' || e.code === 'KeyU' || e.code === 'Backspace') { this.undo(); e.preventDefault(); }
      if (e.code === 'KeyR') { this.restart(); e.preventDefault(); }
    });
    this.startLevel(1);
    this.booted = true;
  }

  startLevel(level) {
    this.level = level; this.R = ROOMS[Math.min(level, FINAL_ROOM)];
    const next = tuneFor(level);
    if (next !== tune) { tune = next; if (this.booted && this.s.sound.musicOn) this.s.sound.startMusic(tune); }
    this.usedUndo = false; this.lostHere = false;
    this.state = startState(this.R); this.history = []; this.anim = null; this.queue = []; this.done = 0; this.fx = []; this.bumpT = 0; this.acts = 0; this.stars = 0;
    this.caught = null; this.caughtT = 0; this.spin = {}; this.turnT = {};
    this.layout();
  }
  get moves() { return this.history.length; }
  reset() { this.threeStars = 0; }

  // ── Layout and input ─────────────────────────────────────────
  touchUI() { return this.s.coarse || this.touchSeen; }
  layout() {
    const band = this.s.bands?.bottom || 0, bottom = H + band, R = this.R;
    this.padY = bottom - PAD_H;
    // the chamber: as big as fits between the top bar and the controls (with room for the hint), centred
    const room = this.padY - TOP - HINT_H;
    const T = this.tile = Math.max(24, Math.min(MAX_T, Math.floor((W - 24) / R.w), Math.floor(room / R.h)));
    this.ox = Math.round((W - R.w * T) / 2);
    this.oy = Math.round(TOP + Math.max(0, (room - R.h * T) / 2));
    const cy = bottom - PAD_H / 2 - 4, r = 30, cx = EDGE + 6 + r * 3;
    this.btn = {
      up: { x: cx, y: cy - r * 2, r }, down: { x: cx, y: cy + r * 2, r }, left: { x: cx - r * 2, y: cy, r }, right: { x: cx + r * 2, y: cy, r },
      undo: { x: W - EDGE - 70, y: cy - 34, r: 0, w: 140, h: 52, rect: true }, restart: { x: W - EDGE - 70, y: cy + 34, r: 0, w: 140, h: 52, rect: true },
    };
  }
  onBandsChange() { this.layout(); }
  hitBtn(x, y) {
    for (const [k, b] of Object.entries(this.btn)) {
      if (b.rect ? Math.abs(x - b.x) <= b.w / 2 + 4 && Math.abs(y - b.y) <= b.h / 2 + 4 : Math.hypot(x - b.x, y - b.y) <= b.r + 8) return k;
    }
    return null;
  }
  // A press on a button acts at once; a swipe anywhere else steps (one tile per swipe stroke); a
  // quick tap on the chamber steps toward the tapped tile. Keys come in as directions too.
  onAction(a, x, y) {
    if (DIR_NAMES.includes(a)) { if (!this.btnHeld) this.try(a); return; }
    if (a === 'press') {
      const b = this.hitBtn(x, y);
      this.btnHeld = !!b;
      if (b === 'undo') this.undo(); else if (b === 'restart') this.restart(); else if (b) this.try(b);
    } else if (a === 'release') this.btnHeld = false;
    else if (a === 'tap' && !this.hitBtn(x, y) && y < this.padY) this.tapTile(x, y);
  }
  /** A tap on the tile next to him (or in line with him) steps that way. */
  tapTile(x, y) {
    const T = this.tile, R = this.R, tx = Math.floor((x - this.ox) / T), ty = Math.floor((y - this.oy) / T);
    if (tx < 0 || ty < 0 || tx >= R.w || ty >= R.h) return;
    const px = this.state.p % R.w, py = Math.floor(this.state.p / R.w), dx = tx - px, dy = ty - py;
    if (dx === 0 && dy === 0) return;
    if (Math.abs(dx) >= Math.abs(dy)) this.try(dx > 0 ? 'right' : 'left'); else this.try(dy > 0 ? 'down' : 'up');
  }
  try(dir) {
    if (this.done || this.caught) return;
    if (this.anim) { if (this.queue.length < 2) this.queue.push(dir); return; }
    const r = move(this.R, this.state, dir);
    if (!r) { this.sfx.bump(); this.bumpT = 0.15; this.bumpDir = dir; this.state.face = dir === 'left' ? -1 : dir === 'right' ? 1 : this.state.face; return; }
    const before = this.state;
    // a move that gets him caught is shown, then taken back when the life is lost (it never counts)
    if (r.caught) { this.caught = { from: before, r }; this.queue = []; } else this.history.push(before);
    this.state = r.state; this.acts++;
    const roll = r.rolled.some((q) => !q.stopped || q.sank) || r.caught?.kind === 'boulder';
    const steps = Math.max(r.path.length, r.push ? r.push.path.length - 1 : 0, roll ? 1.6 : 0, r.turned != null ? 1.4 : 0);
    this.anim = { from: before, r, t: 0, dur: STEP_T * steps };
    for (const q of r.rolled) if (!q.stopped || q.sank) this.spin[q.to] = (this.spin[q.from] || 0) + 1;
    if (r.push?.boulder && !r.push.sank) this.spin[r.push.to] = (this.spin[r.push.from] || 0) + 1;
    // sounds: a push, a slide, the freeze, a sinking stone, plates and doors that change, and the traps
    if (r.turned != null) { this.sfx.mirror(); this.turnT[r.turned] = 0.25; this.bumpT = 0.15; this.bumpDir = dir; }
    else if (r.push) { this.sfx.push(); if (r.push.sank) this.later(STEP_T * (r.push.path.length - 1), () => { this.sfx.sink(); this.splash(r.push.to); }); }
    else this.sfx.step(this.moves);
    if (r.melted.length) { this.sfx.melt(); for (const i of r.melted) this.ripple(i); }
    if (this.R.crystals.length) {
      const all = (q) => this.R.crystals.every((c) => q.lit.includes(c));
      if (!all(before) && all(r.state)) this.later(0.05, () => this.sfx.lit(true)); else if (all(before) && !all(r.state)) this.sfx.lit(false);
    }
    if (r.path.length > 1 || (r.push && r.push.path.length > 2)) this.sfx.slide(r.path.length);
    if (r.froze.length) { this.sfx.freeze(r.froze.length); for (const i of r.froze) this.frost(i); }
    if (r.tripped) { this.sfx.trip(); this.s.fx.shake(3, 0.25); }
    if (roll) this.sfx.roll();
    for (const q of r.rolled) {
      if (q.sank) this.later(STEP_T * 1.6, () => { this.sfx.sink(); this.splash(q.to); });
      else if (q.stopped && q.from === q.to && !r.caught) this.sfx.thud();
    }
    if (this.R.beat && !r.escaped) {
      if (r.beat) {
        this.sfx.beat();
        for (const q of r.darts) { this.fx.push({ kind: 'dart', from: q.from, to: q.path.length ? q.path[q.path.length - 1] : q.from, life: 0.32 }); }
        if (r.darts.length) this.sfx.dart();
        if (spikesUp(r.state) && r.state.tiles.includes(SPIKES)) this.sfx.spikes();
        if (r.flooded.length) { this.sfx.flood(); for (const i of r.flooded) this.ripple(i); }
      } else this.sfx.tick(toBeat(r.state));
    }
    this.platesAndDoors(before, r.state);
  }
  platesAndDoors(a, b) {
    const R = this.R;
    let plate = 0, door = 0;
    for (let i = 0; i < b.tiles.length; i++) {
      const t = b.tiles[i];
      if ('abc'.includes(t)) { const on = (q) => q.p === i || q.blocks.includes(i) || (q.boulders || []).some((o) => o.i === i), was = on(a), now = on(b); if (was !== now) plate = now ? 1 : -1; }
      if ('ABCX'.includes(t)) { const was = doorOpen(R, a, i), now = doorOpen(R, b, i); if (was !== now) door = now ? 1 : -1; }
    }
    if (plate) this.sfx.plate(plate > 0);
    if (door) this.later(0.05, () => this.sfx.door(door > 0));
  }
  undo() {
    if (this.done || this.caught || !this.history.length) return;
    this.anim = null; this.queue = [];
    this.state = this.history.pop(); this.acts++; this.usedUndo = true; this.sfx.undo();
  }
  restart() {
    if (this.done || this.caught) return;
    this.anim = null; this.queue = [];
    if (this.history.length) { this.state = this.history[0]; this.history = []; this.acts++; this.usedUndo = true; this.sfx.restart(); }
  }
  later(t, fn) { this.fx.push({ kind: 'call', t, fn }); }
  frost(i) { const R = this.R; for (let k = 0; k < 6; k++) this.fx.push({ kind: 'spark', x: (i % R.w) + 0.5, y: Math.floor(i / R.w) + 0.5, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, life: 0.5, col: '#e0f2fe' }); }
  ripple(i) { const R = this.R; this.fx.push({ kind: 'ring', x: (i % R.w) + 0.5, y: Math.floor(i / R.w) + 0.5, life: 0.6 }); }
  burst(i, col, n = 14) { const R = this.R; for (let k = 0; k < n; k++) this.fx.push({ kind: 'spark', x: (i % R.w) + 0.5, y: Math.floor(i / R.w) + 0.5, vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.5) * 5, life: 0.5, col }); }
  splash(i) { const R = this.R; for (let k = 0; k < 12; k++) this.fx.push({ kind: 'spark', x: (i % R.w) + 0.5, y: Math.floor(i / R.w) + 0.5, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, life: 0.6, col: '#7dd3fc' }); }

  // ── Play ─────────────────────────────────────────────────────
  tickFx(dt) {
    this.t += dt; this.bumpT = Math.max(0, this.bumpT - dt);
    for (const k in this.turnT) if ((this.turnT[k] -= dt) <= 0) delete this.turnT[k];
    for (const f of this.fx) { if (f.kind === 'call') { f.t -= dt; if (f.t <= 0) { f.fn(); f.done = true; } } else { if (f.vx !== undefined) { f.x += f.vx * dt; f.y += f.vy * dt; } f.life -= dt; } }
    this.fx = this.fx.filter((f) => !f.done && (f.kind === 'call' || f.life > 0));
  }
  update(dt) {
    this.tickFx(dt);
    if (this.done) { if ((this.done -= dt) <= 0) { this.done = 0; this.s.completeLevel(); } return; }
    if (this.caughtT > 0) { if ((this.caughtT -= dt) <= 0) { this.caughtT = 0; this.s.hurt(); } return; }
    if (this.anim) {
      this.anim.t += dt;
      if (this.anim.t >= this.anim.dur) {
        const r = this.anim.r; this.anim = null;
        if (r.caught) { this.caughtBy(r.caught); return; }
        if (r.escaped) { this.escape(); return; }
        if (this.queue.length) this.try(this.queue.shift());
      }
    }
  }
  /** The trap strikes: show it, then the engine takes the life (onLifeLost puts him back). */
  caughtBy(c) {
    this.caughtT = CAUGHT_T;
    const col = { spikes: '#e5e7eb', dart: '#f87171', boulder: '#a8a29e' }[c.kind];
    this.burst(c.at, col, 18);
    this.sfx.caught(c.kind);
    this.s.fx.shake(c.kind === 'boulder' ? 9 : 5, 0.3);
  }
  onLifeLost() {
    this.lostHere = true;
    if (this.caught) { this.state = this.caught.from; this.caught = null; }
    this.anim = null; this.queue = []; this.caughtT = 0;
  }
  escape() {
    const s = this.s, L = this.level, par = this.R.par, moves = this.moves;
    const stars = moves <= par ? 3 : moves <= Math.ceil(par * 4 / 3) ? 2 : 1;
    this.stars = stars; this.done = 1.5;
    s.award(Math.round((300 + 20 * Math.max(0, 2 * par - moves)) * L), W / 2, 260, { color: '#86efac', size: 24 });
    if (stars === 3) { s.award(100 * L, W / 2, 300, { color: '#fde047', size: 22 }); s.unlock('par'); if ((this.threeStars = (this.threeStars || 0) + 1) >= 5) s.unlock('master'); }
    if (L >= 6 && !this.usedUndo && !this.lostHere) s.unlock('clean');
    if (L >= FINAL_ROOM) { s.unlock('escaped'); if (moves <= par) s.unlock('shadow'); }
    s.fx.text(W / 2, 200, '★'.repeat(stars) + '☆'.repeat(3 - stars), { color: '#fde047', size: 36, life: 1.4 });
    s.fx.text(W / 2, 236, `${moves} moves · par ${par}`, { color: '#fef3c7', size: 16, life: 1.4 });
    s.unlock('first');
    this.sfx.escape(); this.sfx.stars(stars); s.fx.flash('#fef3c7', 0.15);
  }
  idle(dt) { this.tickFx(dt); }

  // ── Drawing ──────────────────────────────────────────────────
  /** Where he, the blocks and the boulders are drawn (between tiles while a move plays). */
  positions() {
    const R = this.R, s = this.state, a = this.anim, at = (i) => [(i % R.w), Math.floor(i / R.w)];
    const lerp = (P, Q, f) => [P[0] + (Q[0] - P[0]) * f, P[1] + (Q[1] - P[1]) * f];
    const out = { p: at(s.p), blocks: s.blocks.map((i) => ({ i, xy: at(i) })), boulders: (s.boulders || []).map((b) => ({ b, xy: at(b.i), spin: this.spin[b.i] || 0 })), sinking: [] };
    if (!a) return out;
    const k = a.t / STEP_T, path = [a.from.p, ...a.r.path], seg = Math.min(path.length - 1, Math.floor(k)), f = Math.min(1, k - seg);
    out.p = lerp(at(path[seg]), at(path[Math.min(path.length - 1, seg + 1)]), f);
    const push = a.r.push;
    if (push) {
      const bp = push.path, bs = Math.min(bp.length - 1, Math.floor(k)), bf = Math.min(1, k - bs);
      const xy = lerp(at(bp[bs]), at(bp[Math.min(bp.length - 1, bs + 1)]), bf);
      if (push.sank) out.sinking.push({ xy, k: clamp(k / (bp.length - 1), 0, 1), to: push.to, boulder: push.boulder });
      else if (push.boulder) { const q = out.boulders.find((o) => o.b.i === push.to); if (q) { q.xy = xy; q.spin -= 1 - Math.min(1, k); } }
      else { const b = out.blocks.find((q) => q.i === push.to); if (b) b.xy = xy; }
    }
    // the boulders roll over the whole move
    const rf = clamp(a.t / Math.max(STEP_T, a.dur), 0, 1);
    for (const q of a.r.rolled) {
      if (q.from === q.to) continue;
      if (q.sank) { out.sinking.push({ xy: lerp(at(q.from), at(q.to), rf), k: rf, to: q.to, boulder: true }); continue; }
      if (a.r.caught?.kind === 'boulder' && q.to === a.r.caught.at) { const o = out.boulders.find((b) => b.b.i === q.from); if (o) { o.xy = lerp(at(q.from), at(q.to), rf * 0.55); o.spin += rf * 0.55; } continue; }
      const o = out.boulders.find((b) => b.b.i === q.to); if (o) { o.xy = lerp(at(q.from), at(q.to), rf); o.spin -= 1 - rf; }
    }
    return out;
  }
  render(ctx) {
    const band = this.s.bands?.bottom || 0, bottom = H + band, R = this.R, T = this.tile, s = this.state;
    // the dark of the tomb
    let g = ctx.createRadialGradient(W / 2, TOP + R.h * T / 2, 40, W / 2, TOP + R.h * T / 2, 520);
    g.addColorStop(0, '#2a1c12'); g.addColorStop(1, '#0c0705');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, bottom);
    const pos = this.positions();
    const wet = new Set(pos.sinking.filter((q) => q.k < 1).map((q) => q.to));
    // the floor and what lies in it
    for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
      const i = y * R.w + x, t = wet.has(i) ? WATER : s.tiles[i], X = this.ox + x * T, Y = this.oy + y * T;
      if (SOLID(t)) continue;
      this.drawFloor(ctx, X, Y, T, i, t);
    }
    // the walls, raised (and the dart walls)
    for (let y = 0; y < R.h; y++) for (let x = 0; x < R.w; x++) {
      const t = s.tiles[y * R.w + x];
      if (SOLID(t)) this.drawWall(ctx, this.ox + x * T, this.oy + y * T, T, x, y, t);
    }
    // doors
    for (let i = 0; i < s.tiles.length; i++) if ('ABCX'.includes(s.tiles[i])) this.drawDoor(ctx, this.ox + (i % R.w) * T, this.oy + Math.floor(i / R.w) * T, T, s.tiles[i].toLowerCase(), doorOpen(R, s, i));
    // blocks, the Iceman (back to front)
    const items = pos.blocks.map((b) => ({ y: b.xy[1], draw: () => this.drawBlock(ctx, this.ox + b.xy[0] * T, this.oy + b.xy[1] * T, T, b.i) }));
    for (const o of pos.boulders) items.push({ y: o.xy[1], draw: () => this.drawBoulder(ctx, this.ox + o.xy[0] * T, this.oy + o.xy[1] * T, T, o.spin, o.b) });
    for (const q of pos.sinking) items.push({ y: q.xy[1], draw: () => { ctx.globalAlpha = 1 - q.k * q.k * 0.6; if (q.boulder) this.drawBoulder(ctx, this.ox + q.xy[0] * T, this.oy + q.xy[1] * T + q.k * 6, T, q.k, null); else this.drawBlock(ctx, this.ox + q.xy[0] * T, this.oy + q.xy[1] * T + q.k * 6, T, -1); ctx.globalAlpha = 1; } });
    items.push({ y: pos.p[1] + 0.01, draw: () => this.drawHero(ctx, pos.p) });
    items.sort((a, b) => a.y - b.y).forEach((q) => q.draw());
    for (const f of this.fx) {
      if (f.kind === 'spark') { ctx.globalAlpha = clamp(f.life * 2, 0, 1); ctx.fillStyle = f.col; ctx.fillRect(this.ox + f.x * T - 2, this.oy + f.y * T - 2, 4, 4); }
      else if (f.kind === 'ring') { ctx.globalAlpha = clamp(f.life * 1.6, 0, 1); ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(this.ox + f.x * T, this.oy + f.y * T, T * (0.5 - f.life * 0.5), 0, TAU); ctx.stroke(); }
      else if (f.kind === 'dart') this.drawDart(ctx, f);
    }
    ctx.globalAlpha = 1;
    // torchlight
    g = ctx.createRadialGradient(this.ox + (pos.p[0] + 0.5) * T, this.oy + (pos.p[1] + 0.5) * T, T * 2, this.ox + (pos.p[0] + 0.5) * T, this.oy + (pos.p[1] + 0.5) * T, T * 9);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(8,4,2,0.45)');
    ctx.fillStyle = g; ctx.fillRect(this.ox, this.oy, R.w * T, R.h * T);
    if (R.windows.length) this.drawLight(ctx);
    this.drawHud(ctx);
    this.drawPad(ctx, bottom);
  }
  drawFloor(ctx, X, Y, T, i, t) {
    const v = hash(i * 7 + this.level);
    if (t === SPRING) {                 // a spring: water welling up through a ring of stone
      ctx.fillStyle = '#0e4f74'; ctx.fillRect(X, Y, T, T);
      ctx.fillStyle = '#7a5631'; ctx.beginPath(); ctx.arc(X + T / 2, Y + T / 2, T * 0.42, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#1d75a8'; ctx.beginPath(); ctx.arc(X + T / 2, Y + T / 2, T * 0.3, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(186,230,253,0.8)'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 2; k++) { const ph = (this.t * 0.8 + k / 2) % 1; ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.arc(X + T / 2, Y + T / 2, T * (0.06 + 0.22 * ph), 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1;
      return;
    }
    if (t === WATER) {
      ctx.fillStyle = '#0e4f74'; ctx.fillRect(X, Y, T, T);
      ctx.strokeStyle = 'rgba(125,211,252,0.45)'; ctx.lineWidth = 1.5;
      for (let k = 0; k < 2; k++) { const yy = Y + T * (0.3 + 0.4 * k) + Math.sin(this.t * 2 + i + k) * 2; ctx.beginPath(); ctx.moveTo(X + 5, yy); ctx.quadraticCurveTo(X + T / 2, yy - 4, X + T - 5, yy); ctx.stroke(); }
      return;
    }
    // sandstone floor (ice and the rest sit on it)
    ctx.fillStyle = v < 0.5 ? '#b8915c' : '#c29a63'; ctx.fillRect(X, Y, T, T);
    ctx.strokeStyle = 'rgba(70,45,20,0.45)'; ctx.lineWidth = 1; ctx.strokeRect(X + 0.5, Y + 0.5, T - 1, T - 1);
    if (t === ICE) {
      ctx.fillStyle = 'rgba(207,250,254,0.88)'; ctx.fillRect(X + 1, Y + 1, T - 2, T - 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(X + T * 0.2, Y + T * 0.7); ctx.lineTo(X + T * 0.45, Y + T * 0.45); ctx.moveTo(X + T * 0.55, Y + T * 0.8); ctx.lineTo(X + T * 0.85, Y + T * 0.5); ctx.stroke();
      ctx.strokeStyle = 'rgba(56,189,248,0.4)'; ctx.lineWidth = 1; ctx.strokeRect(X + 1.5, Y + 1.5, T - 3, T - 3);
    } else if (t === SUNK) {
      ctx.fillStyle = '#0e4f74'; ctx.fillRect(X, Y, T, T);
      ctx.fillStyle = '#a7804c'; ctx.fillRect(X + 3, Y + 3, T - 6, T - 6);
      ctx.strokeStyle = 'rgba(70,45,20,0.6)'; ctx.lineWidth = 1; ctx.strokeRect(X + 3.5, Y + 3.5, T - 7, T - 7);
      ctx.strokeStyle = 'rgba(125,211,252,0.55)'; ctx.lineWidth = 1.5; ctx.strokeRect(X + 1.5, Y + 1.5, T - 3, T - 3);
    } else if ('abc'.includes(t)) {
      const s = this.state, on = s.p === i || s.blocks.includes(i);
      ctx.fillStyle = on ? '#6b5236' : '#8b6a40'; ctx.fillRect(X + 5, Y + 5, T - 10, T - 10);
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(X + 5, Y + 5, T - 10, T - 10);
      ctx.fillStyle = GEMS[t]; ctx.globalAlpha = on ? 1 : 0.75; ctx.beginPath(); ctx.arc(X + T / 2, Y + T / 2, T * 0.13, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      if (on) { ctx.strokeStyle = GEMS[t]; ctx.globalAlpha = 0.4 + 0.3 * Math.sin(this.t * 5); ctx.lineWidth = 3; ctx.strokeRect(X + 3, Y + 3, T - 6, T - 6); ctx.globalAlpha = 1; }
    } else if (t === SPIKES) {
      // a bronze grate; the spikes come up through it on the beat (their tips show the move before)
      const up = spikesUp(this.state), soon = !up && toBeat(this.state) === 1;
      ctx.fillStyle = '#6b5236'; ctx.fillRect(X + 3, Y + 3, T - 6, T - 6);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(X + 3, Y + 3, T - 6, T - 6);
      const n = 3, gap = (T - 6) / n;
      for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) {
        const cx = X + 3 + gap * (a + 0.5), cy = Y + 3 + gap * (b + 0.5);
        if (up || soon) {
          const h = up ? gap * 0.8 : gap * 0.28;
          ctx.fillStyle = '#e5e7eb'; ctx.strokeStyle = INK; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(cx - gap * 0.22, cy + gap * 0.25); ctx.lineTo(cx, cy + gap * 0.25 - h); ctx.lineTo(cx + gap * 0.22, cy + gap * 0.25); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else { ctx.fillStyle = '#2a1c12'; ctx.beginPath(); ctx.arc(cx, cy, gap * 0.16, 0, TAU); ctx.fill(); }
      }
      if (soon) { ctx.strokeStyle = `rgba(248,113,113,${0.5 + 0.4 * Math.sin(this.t * 8)})`; ctx.lineWidth = 2.5; ctx.strokeRect(X + 2, Y + 2, T - 4, T - 4); }
    } else if (t === MIRROR_A || t === MIRROR_B) {
      // a bronze mirror on a stand, turned by pushing against it (it swings round when turned)
      const k = this.turnT[i] ? this.turnT[i] / 0.25 : 0, sgn = t === MIRROR_A ? 1 : -1, ang = sgn * (Math.PI / 4) * (1 - 2 * k);
      ctx.fillStyle = '#5a3e22'; ctx.beginPath(); ctx.arc(X + T / 2, Y + T / 2, T * 0.36, 0, TAU); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.save(); ctx.translate(X + T / 2, Y + T / 2); ctx.rotate(-ang);
      ctx.fillStyle = '#7c5a2e'; ctx.fillRect(-T * 0.46, -T * 0.09, T * 0.92, T * 0.18);
      const g = ctx.createLinearGradient(0, -T * 0.06, 0, T * 0.06); g.addColorStop(0, '#fff7d6'); g.addColorStop(1, '#d9b45a');
      ctx.fillStyle = g; ctx.fillRect(-T * 0.42, -T * 0.05, T * 0.84, T * 0.1);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(-T * 0.46, -T * 0.09, T * 0.92, T * 0.18);
      ctx.restore();
    } else if (t === TRIP) {
      // a loose flagstone, a little proud of the floor (sunk once it has been stepped on)
      const pressed = (this.state.boulders || []).some((b) => b.tripped);
      ctx.fillStyle = pressed ? '#9a7647' : '#d0a970'; ctx.fillRect(X + 4, Y + (pressed ? 5 : 3), T - 8, T - 8);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(X + 4, Y + (pressed ? 5 : 3), T - 8, T - 8);
      ctx.strokeStyle = 'rgba(60,35,12,0.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(X + T * 0.3, Y + T * 0.25); ctx.lineTo(X + T * 0.45, Y + T * 0.55); ctx.lineTo(X + T * 0.7, Y + T * 0.62); ctx.stroke();
    } else if (t === STAIRS) {
      const g = ctx.createLinearGradient(X, Y, X, Y + T); g.addColorStop(0, '#fde68a'); g.addColorStop(1, '#a16207');
      ctx.fillStyle = g; ctx.fillRect(X + 2, Y + 2, T - 4, T - 4);
      ctx.strokeStyle = 'rgba(80,40,10,0.7)'; ctx.lineWidth = 2; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(X + 3, Y + (T * k) / 4); ctx.lineTo(X + T - 3, Y + (T * k) / 4); ctx.stroke(); }
      ctx.fillStyle = `rgba(255,251,235,${0.25 + 0.15 * Math.sin(this.t * 3)})`; ctx.fillRect(X + 2, Y + 2, T - 4, T - 4);
    }
  }
  drawWall(ctx, X, Y, T, x, y, kind = WALL) {
    ctx.fillStyle = '#5a3e22'; ctx.fillRect(X, Y, T, T);
    ctx.fillStyle = '#7a5631'; ctx.fillRect(X, Y, T, T - 7);
    ctx.strokeStyle = 'rgba(30,18,8,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X, Y + (T - 7) / 2); ctx.lineTo(X + T, Y + (T - 7) / 2); ctx.moveTo(X + ((x + y) % 2 ? T / 2 : T / 4), Y); ctx.lineTo(X + ((x + y) % 2 ? T / 2 : T / 4), Y + (T - 7) / 2); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.strokeRect(X + 0.5, Y + 0.5, T - 1, T - 1);
    if (kind === WINDOW) {
      // a shaft of sky in the wall: the sun shines in through it
      ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.arc(X + T / 2, Y + (T - 7) / 2, T * 0.28, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(X + T / 2, Y + (T - 7) / 2, T * 0.17, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X + T / 2, Y + (T - 7) / 2, T * 0.28, 0, TAU); ctx.stroke();
    }
    if (kind === CRYSTAL) {
      // the crystal: dull in the dark, blazing in the sun
      const lit = (this.state.lit || []).includes(y * this.R.w + x), cx = X + T / 2, cy = Y + (T - 7) / 2, r = T * 0.3;
      if (lit) { const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, T * 0.9); g.addColorStop(0, 'rgba(253,224,71,0.7)'); g.addColorStop(1, 'rgba(253,224,71,0)'); ctx.fillStyle = g; ctx.fillRect(X - T / 2, Y - T / 2, T * 2, T * 2); }
      ctx.fillStyle = lit ? '#fef08a' : '#8a7a3a'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.7, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.7, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = lit ? '#fff' : 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx - r * 0.3, cy - r * 0.3); ctx.lineTo(cx, cy - r * 0.7); ctx.stroke();
    }
    if (kind === DART_L || kind === DART_R) {
      // a carved face whose mouth shoots a dart along the row (it glows the move before)
      const dir = kind === DART_R ? 1 : -1, soon = toBeat(this.state) === 1, mx = X + T / 2 + dir * T * 0.3, my = Y + (T - 7) / 2;
      ctx.fillStyle = '#5a3e22'; ctx.beginPath(); ctx.arc(X + T / 2, my, T * 0.3, 0, TAU); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = INK; ctx.fillRect(X + T / 2 - T * 0.14, my - T * 0.1, T * 0.08, T * 0.06); ctx.fillRect(X + T / 2 + T * 0.06, my - T * 0.1, T * 0.08, T * 0.06);
      ctx.fillStyle = soon ? `rgba(248,113,113,${0.65 + 0.35 * Math.sin(this.t * 8)})` : '#1a0f07';
      ctx.beginPath(); ctx.arc(mx, my + T * 0.06, T * 0.09, 0, TAU); ctx.fill();
    }
  }
  drawBoulder(ctx, X, Y, T, spin, b) {
    const cx = X + T / 2, cy = Y + T / 2, r = T * 0.42;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(cx + 2, cy + r * 0.75, r * 0.9, r * 0.3, 0, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#d6c7b0'); g.addColorStop(1, '#6e5f4d');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    // cracks that turn as it rolls
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((spin || 0) * Math.PI / 2);
    ctx.strokeStyle = 'rgba(60,45,30,0.75)'; ctx.lineWidth = 1.4; ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.2); ctx.lineTo(-r * 0.1, 0); ctx.lineTo(r * 0.2, -r * 0.45); ctx.moveTo(-r * 0.1, 0); ctx.lineTo(r * 0.1, r * 0.55); ctx.moveTo(r * 0.35, r * 0.1); ctx.lineTo(r * 0.65, r * 0.2);
    ctx.stroke(); ctx.restore();
    // a waiting boulder shows which way it will roll
    if (b && !b.tripped) {
      const d = DIRS[b.dir], ax = cx + d[0] * T * 0.66, ay = cy + d[1] * T * 0.66, a = T * 0.2;
      ctx.fillStyle = `rgba(248,113,113,${0.55 + 0.3 * Math.sin(this.t * 4)})`; ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath();
      ctx.moveTo(ax + d[0] * a, ay + d[1] * a); ctx.lineTo(ax - d[1] * a - d[0] * a * 0.5, ay + d[0] * a - d[1] * a * 0.5); ctx.lineTo(ax + d[1] * a - d[0] * a * 0.5, ay - d[0] * a - d[1] * a * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
  /** The sunbeams, from each window to wherever they stop. */
  drawLight(ctx) {
    const R = this.R, T = this.tile, s = this.state, c = (i) => [this.ox + ((i % R.w) + 0.5) * T, this.oy + (Math.floor(i / R.w) + 0.5) * T];
    for (const w of R.windows) {
      const { beam } = traceBeams({ ...R, windows: [w] }, s);
      const pts = [c(w.i)];
      for (const i of beam) pts.push(c(i));
      // stop at the edge of whatever stopped it (or the crystal's middle)
      const last = beam.length ? beam[beam.length - 1] : w.i, prev = pts.length > 1 ? pts[pts.length - 2] : pts[0];
      if (s.tiles[last] !== CRYSTAL) { const L = pts[pts.length - 1], d = beam.length ? [Math.sign(L[0] - prev[0]), Math.sign(L[1] - prev[1])] : DIRS[w.dir]; pts.push([L[0] + d[0] * T * 0.45, L[1] + d[1] * T * 0.45]); }
      const line = (wd, col) => { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); };
      line(T * 0.5, `rgba(253,224,71,${0.13 + 0.03 * Math.sin(this.t * 3)})`);
      line(T * 0.22, 'rgba(254,240,138,0.35)');
      line(2.5, 'rgba(255,251,235,0.9)');
      ctx.lineCap = 'butt';
    }
  }
  drawDart(ctx, f) {
    const R = this.R, T = this.tile, k = 1 - f.life / 0.32;
    const x0 = this.ox + ((f.from % R.w) + 0.5) * T, x1 = this.ox + ((f.to % R.w) + 0.5) * T, y = this.oy + (Math.floor(f.from / R.w) + 0.42) * T;
    const x = x0 + (x1 - x0) * Math.min(1, k * 1.6), dir = Math.sign(x1 - x0) || 1;
    ctx.strokeStyle = 'rgba(254,202,202,0.55)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 + dir * T * 0.4, y); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = '#fef3c7'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - dir * T * 0.35, y); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = '#e5e7eb'; ctx.beginPath(); ctx.moveTo(x + dir * T * 0.12, y); ctx.lineTo(x, y - 3); ctx.lineTo(x, y + 3); ctx.closePath(); ctx.fill();
  }
  drawDoor(ctx, X, Y, T, letter, open) {
    if (open) {                         // the slab has slid up into the lintel: a dark doorway with its gem above
      ctx.fillStyle = 'rgba(40,24,10,0.35)'; ctx.fillRect(X + 3, Y + 3, T - 6, T - 6);
      ctx.fillStyle = '#4a3320'; ctx.fillRect(X, Y, 4, T); ctx.fillRect(X + T - 4, Y, 4, T); ctx.fillRect(X, Y, T, 6);
      ctx.fillStyle = GEMS[letter]; ctx.beginPath(); ctx.arc(X + T / 2, Y + 3, 3, 0, TAU); ctx.fill();
      return;
    }
    ctx.fillStyle = '#4a3320'; ctx.fillRect(X + 2, Y, T - 4, T);
    ctx.fillStyle = '#6b4a2c'; ctx.fillRect(X + 4, Y + 2, T - 8, T - 10);
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(X + 2, Y, T - 4, T);
    ctx.fillStyle = GEMS[letter]; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(X + T / 2, Y + T * 0.25); ctx.lineTo(X + T * 0.65, Y + T * 0.45); ctx.lineTo(X + T / 2, Y + T * 0.65); ctx.lineTo(X + T * 0.35, Y + T * 0.45); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  drawBlock(ctx, X, Y, T, i) {
    const m = Math.max(2, T * 0.06), lip = Math.max(4, T * 0.16), w = T - 2 * m, h = T - 2 * m;
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(ctx, X + m + 2, Y + m + 4, w, h, 4); ctx.fill();
    // the front face, then the top
    ctx.fillStyle = '#8a6236'; roundRect(ctx, X + m, Y + m, w, h, 4); ctx.fill();
    const g = ctx.createLinearGradient(X, Y + m, X, Y + m + h - lip); g.addColorStop(0, '#e6c187'); g.addColorStop(1, '#c99a5c');
    ctx.fillStyle = g; roundRect(ctx, X + m, Y + m, w, h - lip, 4); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; roundRect(ctx, X + m, Y + m, w, h, 4); ctx.stroke();
    ctx.strokeStyle = 'rgba(70,40,15,0.5)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(X + m + 2, Y + m + h - lip); ctx.lineTo(X + m + w - 2, Y + m + h - lip); ctx.stroke();
    // a carved glyph on top: an eye, a sun or a scarab
    ctx.strokeStyle = 'rgba(90,55,25,0.9)'; ctx.fillStyle = 'rgba(90,55,25,0.9)'; ctx.lineWidth = Math.max(1.4, T * 0.04);
    const cx = X + T / 2, cy = Y + m + (h - lip) / 2, r = T * 0.13, kind = i < 0 ? 0 : i % 3;
    ctx.beginPath();
    if (kind === 0) { ctx.ellipse(cx, cy, r * 1.5, r * 0.75, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, r * 0.42, 0, TAU); ctx.fill(); }
    else if (kind === 1) { ctx.arc(cx, cy, r * 0.8, 0, TAU); for (let k = 0; k < 8; k++) { const a = (k * TAU) / 8; ctx.moveTo(cx + Math.cos(a) * r * 1.15, cy + Math.sin(a) * r * 1.15); ctx.lineTo(cx + Math.cos(a) * r * 1.6, cy + Math.sin(a) * r * 1.6); } ctx.stroke(); }
    else { ctx.ellipse(cx, cy + r * 0.2, r * 0.75, r, 0, 0, TAU); ctx.moveTo(cx, cy - r * 0.8); ctx.lineTo(cx, cy + r * 1.2); ctx.moveTo(cx - r * 0.75, cy - r * 0.3); ctx.lineTo(cx - r * 1.5, cy - r); ctx.moveTo(cx + r * 0.75, cy - r * 0.3); ctx.lineTo(cx + r * 1.5, cy - r); ctx.stroke(); }
  }
  drawHero(ctx, p) {
    const T = this.tile, X = this.ox + (p[0] + 0.5) * T, Y = this.oy + (p[1] + 0.86) * T;
    let bx = 0, by = 0;
    if (this.bumpT > 0) { const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[this.bumpDir] || [0, 0], k = Math.sin((this.bumpT / 0.15) * Math.PI) * 4; bx = d[0] * k; by = d[1] * k; }
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(X, Y, T * 0.3, T * 0.1, 0, 0, TAU); ctx.fill();
    const moving = !!this.anim;
    const up = this.done > 0 ? clamp(1 - this.done / 1.5, 0, 1) : 0;   // escaping: he climbs the stairs into the light
    if (up) { ctx.save(); ctx.globalAlpha = 1 - up * 0.95; by -= up * T * 0.5; }
    drawIceman(ctx, { x: X + bx, y: Y + by, k: T / 78, stage: 3, face: this.state.face || 1, mode: moving ? 'run' : 'idle', phase: this.t * 16, t: this.t, slash: null, hurt: 0, blinkOut: false, heat: 0, land: 0 }, this.s.gold ? PAL.gold : PAL.ice, null);
    if (up) ctx.restore();
  }
  drawHud(ctx) {
    const R = this.R, par = R.par, m = this.moves;
    ctx.fillStyle = 'rgba(20,12,6,0.75)'; roundRect(ctx, 10, 10, W - 20, 42, 12); ctx.fill();
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillStyle = '#fcd34d'; ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(`${this.level} · ${R.name}`, 22, 31);
    ctx.textAlign = 'right'; ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillStyle = m <= par ? '#86efac' : m <= Math.ceil(par * 4 / 3) ? '#fde047' : '#fdba74';
    ctx.fillText(`${m} moves`, W - 98, 31);
    ctx.fillStyle = '#e7d3b0'; ctx.font = '700 13px system-ui, sans-serif'; ctx.fillText(`par ${par}`, W - 22, 31);
    if (R.beat) {
      // the tomb's beat: one pip a move; when two are lit, the next move is when the traps strike
      // (and on that move all three light up red)
      const struck = spikesUp(this.state), lit = struck ? BEAT : this.state.t % BEAT, bx = W - 216;
      for (let k = 0; k < BEAT; k++) {
        const on = k < lit, warn = lit === BEAT - 1 && k === BEAT - 1;
        ctx.fillStyle = struck ? '#f87171' : warn ? `rgba(248,113,113,${0.6 + 0.4 * Math.sin(this.t * 8)})` : on ? '#fcd34d' : 'rgba(252,211,77,0.18)';
        ctx.beginPath(); ctx.arc(bx + k * 13, 31, 4.5, 0, TAU); ctx.fill();
      }
    }
    // the chamber's hint, under it
    const by = this.oy + R.h * this.tile + 22;
    if (by < this.padY - 6) {
      ctx.textAlign = 'center'; ctx.font = '600 12px system-ui, sans-serif'; ctx.fillStyle = 'rgba(253,230,138,0.8)';
      wrap(ctx, R.hint, W / 2, by, W - 60, 16);
    }
  }
  drawPad(ctx, bottom) {
    const y0 = this.padY;
    ctx.fillStyle = 'rgba(12,7,4,0.85)'; ctx.fillRect(0, y0, W, bottom - y0);
    ctx.strokeStyle = '#5a3e22'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(W, y0); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [k, b] of Object.entries(this.btn)) {
      if (b.rect) {
        ctx.fillStyle = 'rgba(90,62,34,0.9)'; roundRect(ctx, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 12); ctx.fill();
        ctx.strokeStyle = '#b08850'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = (k === 'undo' ? this.history.length : this.history.length) ? '#fef3c7' : 'rgba(254,243,199,0.4)'; ctx.font = '800 15px system-ui, sans-serif';
        ctx.fillText(k === 'undo' ? '↶ UNDO' : '⟲ RESTART', b.x, b.y);
      } else {
        ctx.fillStyle = 'rgba(90,62,34,0.9)'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#b08850'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = '#fef3c7'; ctx.font = '800 22px system-ui, sans-serif';
        ctx.fillText({ up: '▲', down: '▼', left: '◀', right: '▶' }[k], b.x, b.y + 1);
      }
    }
    if (!this.touchUI()) { ctx.font = '600 10px system-ui, sans-serif'; ctx.fillStyle = 'rgba(253,230,138,0.5)'; ctx.fillText('Arrow keys move · Z undo · R restart', W / 2, bottom - 10); }
  }
}

function wrap(ctx, text, x, y, maxW, lh) {
  const words = String(text || '').split(' '); let line = '', yy = y;
  for (const w of words) { const t = line ? `${line} ${w}` : w; if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, yy); line = w; yy += lh; } else line = t; }
  if (line) ctx.fillText(line, x, yy);
}
