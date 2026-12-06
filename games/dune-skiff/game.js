// ─────────────────────────────────────────────────────────────
//  DUNE SKIFF — Zone 6 · game 3 (the desert kingdom). Built in sections for review.
//
//  The Iceman has come down off the frozen mountain (Avalanche Run) into the desert, in a sand skiff:
//  a land yacht with a big sail. You see the course from behind the skiff. Steer between the rocks
//  and the cacti, TUCK for speed, fly off the dune crests, and BEAT THE CLOCK: every checkpoint gate
//  gives you the time for the next stretch. A hit is a spin-out (no life lost, but the clock gains);
//  only running out of time costs a life, and you start again at the last gate.
//
//  The sun melts him (section 2): pick up the ice blocks, ride through the shadows of the rock
//  spires, splash through an oasis. Too hot, he melts and the skiff slows.
//
//  Quicksand and ruins (section 3): steer round the quicksand (JUMP the pits right across the
//  course), ride through the arch in each ruined wall, and between the pillars.
//
//  Desert creatures (section 4): scorpions pop out of the sand and scuttle across (jump them), and
//  sand worms burst out on one side of the course after another (a ripple warns you which).
//
//  More to do (after the difficulty retune): boost pads on the safe line, and a burst of speed off a
//  clean landing (1); the Fire King's racers, rival skiffs to overtake, bump and ride the slipstream
//  of (2); tricks off the dunes, a barrel roll (JUMP again in the air) and a sail grab (TUCK in the
//  air), with a longer burst for a roll landed and a wipe-out for one landed halfway (3); sandstorms
//  (their wind drifts you, their sand hides what is ahead) and treasure chests off the safe line (4).
//
//  Fifteen courses; courses 5 and 10 are mirage rushes with no clock.
//
//  The rules live in world.js (pure, shared with check.mjs, test.mjs and bench.mjs). This file is
//  input, camera, drawing, sound and points.
// ─────────────────────────────────────────────────────────────
import { runGame, roundRect, clamp } from '../../assets/js/engine.js';
import { CourseSim, makeCourse, groundAt, bendAt, HALF, EDGE, HOT, PAD_W, DRAFT_X, DRAFT_T, GRAB_MIN, STORM_SEE, stormAt, windAt, WALL_H, WORM_R, WORM_STIR, WORM_RISE, BONUS_LEVELS, FINAL_LEVEL } from './world.js';
import { drawSkiff, RIVALS, cactusSprite, rockSprite, palmSprite, spireSprite, iceSprite, pillarSprite, scorpionSprite, STONE, WORM, PAL } from './art.js';
import { MUSIC, tuneFor, makeSfx } from './sfx.js';

const ID = 'dune-skiff';
const W = 480, H = 720;
const HORIZON = 286;                 // screen y of the level horizon (flat sand vanishes here)
const SLED_Y = 600;                  // screen y of the sand under the skiff
const CAM_H = 3.4;                   // the camera's height above the skiff (m) …
const BACK = 7.5;                    // … and how far behind it (m)
const F = (SLED_Y - HORIZON) * BACK / CAM_H;   // projection scale: pixels per metre at 1 m from the camera
const FAR = 230;                     // how far ahead the sand is drawn (m)
const ARRIVE_T = 1.4;                // seconds rolling into the oasis after the finish line
const PANEL = 96;                    // height of the touch buttons when they sit on the picture
const TAU = Math.PI * 2;
const ORD = ['', '1st', '2nd', '3rd', '4th'];
const INK = '#05050a';

const lerp = (a, b, t) => a + (b - a) * t;
const hash = (n) => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); return ((n ^ (n >>> 15)) >>> 0) / 4294967296; };
const mixA = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const DUST = [190, 142, 92];         // the colour of a sandstorm
const mix = (a, b, t) => `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;

// The time of day changes across the desert.
const SKIES = {
  morning: { sky: ['#4f8fd6', '#9cc8ec', '#f6e7c8'], sun: '#fff7d6', haze: [246, 226, 190], sand: [[236, 196, 128], [226, 183, 116]], course: [[200, 140, 86], [190, 130, 80]], mesa: ['#c98a5a', '#b06f44'], dune: [232, 190, 124] },
  noon:    { sky: ['#2f7fd6', '#8fc3ee', '#fbf0d2'], sun: '#ffffff', haze: [252, 238, 206], sand: [[244, 206, 136], [234, 194, 124]], course: [[210, 150, 92], [200, 140, 86]], mesa: ['#d39462', '#b8794a'], dune: [240, 200, 132] },
  sunset:  { sky: ['#3a2f6b', '#d9735a', '#ffc27a'], sun: '#ffd08a', haze: [255, 196, 140], sand: [[224, 160, 102], [212, 148, 94]], course: [[180, 112, 72], [170, 104, 66]], mesa: ['#8a4a52', '#6e3a48'], dune: [214, 150, 98] },
  dusk:    { sky: ['#0f1336', '#3b2f6b', '#a2627a'], sun: '#f4c2a0', haze: [150, 104, 124], sand: [[150, 112, 108], [140, 104, 100]], course: [[116, 80, 80], [108, 74, 74]], mesa: ['#3a2b4f', '#2c2140'], dune: [144, 106, 104] },
  mirage:  { sky: ['#4b2f86', '#c05fa8', '#ffd6a8'], sun: '#fff0f6', haze: [255, 214, 190], sand: [[240, 190, 150], [230, 178, 140]], course: [[214, 156, 120], [204, 146, 112]], mesa: ['#a35a8a', '#844874'], dune: [236, 186, 146] },
};
const skyFor = (level, bonus) => (bonus ? SKIES.mirage : level >= 15 ? SKIES.dusk : level >= 11 ? SKIES.sunset : level >= 6 ? SKIES.noon : SKIES.morning);

const LEVEL_INFO = {
  1: 'Beat the clock: every checkpoint gives you time for the next stretch. The sun melts you, so grab the ice blocks.',
  2: 'Rocks too: JUMP hops a rock (not a cactus). The Fire King\'s racers ride with you: sit in one\'s wake to slingshot past. Teal pads boost you.',
  3: 'Dunes! Hit a crest fast and fly: JUMP again in the air for a barrel roll. JUMP the scorpions. The clock is tight from here: tuck!',
  4: 'Ruins and sandstorms! Ride through the arch in each wall. In a storm, steer against the wind. Gold chests lie off the safe line.',
  6: 'Noon: the sun is fiercest. Too hot and the skiff slows: cool off in the ice, the oases and the spires\' shadows. JUMP the fallen columns.',
  7: 'More scorpions, and three spires to cool off in. Keep tucking: a stretch forgives one spin-out, not two.',
  9: 'Quicksand right across the course! JUMP it. Four checkpoints now.',
  12: 'Faster sand, taller dunes. Only a second of spare time carries past each checkpoint: tuck on every straight.',
  11: 'Sand worms! When the sand ripples, one is coming up on that side: ride on the other. And tuck: the clock is tight now.',
  13: 'Two sand worms lie in wait on this course. Faster still, and the dunes stand taller.',
  15: 'The last course, at dusk. Everything the desert has.',
};

let tune = MUSIC.dunes;              // the tune of the course in play (sfx.js)

runGame({
  id: ID,
  width: W, height: H,
  lives: 3,
  extend: { maxH: 900, topShare: 0 },
  finalLevel: FINAL_LEVEL,
  bonusLevels: BONUS_LEVELS,
  bonusTime: 20,
  winTitle: 'You crossed the desert!',
  comboWindow: 3,
  comboStep: 3,
  maxMultiplier: 5,
  get music() { return tune; },                             // (the engine re-applies this after a pause, so it follows the course's tune)
  levelName: 'Course',
  levelTitle: (level) => `Course ${level}`,
  clearText: 'MADE IT IN TIME!',
  levelInfo: (level, bonus) => (bonus ? '★ Mirage rush! No clock: dunes and crystals for 20 seconds.' : LEVEL_INFO[level] || 'Faster sand, a tighter clock.'),
  titleHint: 'A spin-out costs you time, not a life. Only the clock can take a life.',
  create: (shell) => new DuneSkiff(shell),
});

class DuneSkiff {
  constructor(s) {
    this.s = s;
    this.t = 0; this.camX = 0; this.camY = CAM_H; this.dust = []; this.clips = [];
    this.cactusArt = [0, 1, 2].map(cactusSprite); this.rockArt = [0, 1, 2].map(rockSprite); this.palmArt = [0, 1].map(palmSprite);
    this.spireArt = [0, 1].map(spireSprite); this.iceArt = iceSprite(); this.pillarArt = [0, 1, 2].map(pillarSprite); this.scorpArt = [0, 1].map(scorpionSprite);
    this.touchSeen = false; this.btnOn = { left: false, right: false, tuck: false, jump: false };
    this.layout();
    s.canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && !this.touchSeen) { this.touchSeen = true; this.layout(); } });
    this.sfx = makeSfx(s.sound);
    this.boot = true; this.startLevel(1, false); this.boot = false;      // (the title screen does not start the tune)
  }

  startLevel(level, bonus) {
    this.level = level; this.bonus = bonus;
    this.course = makeCourse(level, this.s.rng, bonus);
    this.sim = new CourseSim(this.course);
    this.sky = skyFor(level, bonus);
    this.paid = 0; this.dust = []; this.livesAtStart = this.s.lives; this.wormHit = false; this.scorpJumps = 0; this.warned = new Set(); this.arrive = 0; this.arrived = false; this.lastTick = 99;
    this.snapCamera();
    tune = tuneFor(level, bonus); this.bpm = 0; this.loopT = 0; this.lastDir = 0;
    if (!this.boot && this.s.sound.musicOn) this.s.sound.startMusic(tune);
  }
  snapCamera() { const p = this.sim.p; this.camX = p.x; this.camY = p.y + CAM_H; }
  onLifeLost() { this.sim.reset(); this.snapCamera(); this.paid = Math.floor(this.sim.p.z / 100); this.dust = []; this.lastTick = 99; }
  onAction() { /* the controls are read each step (keys and touch) */ }

  // ── Layout and input ─────────────────────────────────────────
  touchUI() { return this.s.coarse || this.touchSeen; }
  layout() {
    const band = this.s.bands?.bottom || 0, inBand = band >= 150;
    const cy = inBand ? H + band * 0.5 : H - PANEL / 2, r = inBand ? 46 : 40;
    // kept 30 px clear of the screen's side edges: iPhones start their own swipes there
    const lx = 30 + r, jx = W - 30 - (r + 4);
    this.ctl = { left: { x: lx, y: cy, r }, right: { x: lx + r * 2 + 10, y: cy, r }, tuck: { x: jx - (r + 4) - (r - 4) - 10, y: cy + 8, r: r - 4 }, jump: { x: jx, y: cy - 4, r: r + 4 } };
  }
  onBandsChange() { this.layout(); }
  /** Which buttons fingers rest on: each finger presses the button it is nearest to. (The engine keeps
   *  its finger list honest on phones: a finger whose lift was never reported is let go. See touch.js.) */
  buttons() {
    const on = { left: false, right: false, tuck: false, jump: false }, C = this.ctl;
    for (const q of this.s.input.pointers.values()) {
      let best = null, bd = 1e9;
      for (const k of ['left', 'right', 'tuck', 'jump']) { const b = C[k], d = Math.hypot(q.x - b.x, q.y - b.y); if (d < b.r + 24 && d - b.r < bd) { bd = d - b.r; best = k; } }
      if (best) on[best] = true;
    }
    return on;
  }
  readInput() {
    const i = this.s.input, tb = this.btnOn = this.touchUI() ? this.buttons() : { left: false, right: false, tuck: false, jump: false };
    const left = i.isDown('left') || tb.left, right = i.isDown('right') || tb.right;
    return { dir: (right ? 1 : 0) - (left ? 1 : 0), tuck: i.isDown('down') || tb.tuck, jump: i.isDown('up') || i.isDown('action') || tb.jump };
  }

  // ── Play ─────────────────────────────────────────────────────
  update(dt) {
    const s = this.s, sim = this.sim, p = sim.p, L = this.level;
    this.t += dt;
    if (this.arrived) {                                   // rolling into the oasis
      p.v = Math.max(0, p.v - 30 * dt); p.z += p.v * dt; p.y = groundAt(this.course, p.z);
      this.follow(dt); this.drift(dt);
      if (this.arrive > 0 && (this.arrive -= dt) <= 0) s.completeLevel();
      return;
    }
    const events = sim.step(this.readInput(), dt);
    this.follow(dt);
    const sx = W / 2, sy = SLED_Y - 80;
    for (const e of events) {
      if (e.type === 'spin') {
        s.resetCombo(); this.sfx.spin(); s.fx.shake(7, 0.25);
        const what = { cactus: 'CACTUS!', rock: 'ROCK!', pillar: 'PILLAR!', column: 'COLUMN!', wall: 'THE WALL!', scorpion: 'SCORPION!', worm: 'SAND WORM!', roll: 'WIPE-OUT!' }[e.by && e.by.kind] || 'SPIN-OUT!';
        if (e.by && e.by.kind === 'roll') this.sfx.wipe();
        s.fx.text(sx, sy - 40, what, { color: '#fca5a5', size: 26 });
        this.puff(36, '#f3d19a');
        if (e.by && e.by.kind === 'wall') { this.sfx.crumble(); this.puff(30, '#d9a066'); s.fx.shake(10, 0.3); }
        if (e.by && e.by.kind === 'scorpion') this.sfx.sting();
        if (e.by && e.by.kind === 'worm') { this.sfx.chomp(); s.fx.shake(12, 0.35); this.wormHit = true; }
      } else if (e.type === 'near') {
        s.award(5 * L, sx + (e.o.x > p.x ? 60 : -60), sy, { chain: true, color: '#fde68a', size: 18 });
        this.sfx.near(e.o.x > p.x ? 0.8 : -0.8);
      } else if (e.type === 'crystal') {
        s.award(10 * L, sx, sy + 10, { chain: true, color: '#a5f3fc', size: 18 });
        this.sfx.crystal(s.comboCount);
      } else if (e.type === 'hop') {
        this.sfx.hop();
      } else if (e.type === 'launch') {
        this.sfx.launch();
      } else if (e.type === 'air') {
        const pts = Math.round((60 + 80 * e.t) * L);
        s.award(pts, sx, sy - 30, { chain: true, color: '#fde047', size: 24 });
        s.fx.text(sx, sy - 70, `${e.t.toFixed(1)} s AIR!`, { color: '#fef9c3', size: 22, life: 1.1 });
        this.sfx.land(); this.sfx.air(e.t); this.puff(26, '#f6dcae');
        if (e.t >= 2) s.unlock('airtime');
      } else if (e.type === 'land') {
        this.sfx.land(); this.puff(14, '#f6dcae');
      } else if (e.type === 'cleared') {
        this.sfx.cleared(); s.award(8 * L, sx, sy - 10, { chain: true, color: '#fde68a', size: 18 });
        if (e.o.kind === 'scorpion' && ++this.scorpJumps >= 3) s.unlock('scorpions');
      } else if (e.type === 'soft') {
        this.sfx.soft(); s.fx.text(sx, sy - 40, 'SOFT SAND!', { color: '#fed7aa', size: 20, life: 0.9 });
      } else if (e.type === 'boost') {
        s.award(25 * L, sx, sy + 10, { chain: true, color: '#5eead4', size: 18 });
        s.fx.text(W / 2, 250, 'BOOST!', { color: '#ccfbf1', size: 26, life: 0.9 }); this.sfx.boost(); this.puff(30, '#99f6e4'); s.fx.shake(2, 0.15);
      } else if (e.type === 'overtake') {
        s.award(40 * L, sx, sy - 20, { chain: true, color: RIVALS[e.q.id].flag, size: 20 });
        s.fx.text(W / 2, 250, `PASSED ${RIVALS[e.q.id].name}!  ${ORD[e.pos]}`, { color: '#fef3c7', size: 20, life: 1.1 });
        this.sfx.overtake(e.pos); if (e.pos === 1) this.puff(18, '#fde68a');
      } else if (e.type === 'passedBy') {
        this.sfx.roarPast(clamp((e.q.x - p.x) / 4, -1, 1));
      } else if (e.type === 'bump') {
        this.sfx.bump(clamp((e.q.x - p.x) / 3, -1, 1)); s.fx.shake(5, 0.2); this.puff(16, '#f3d19a');
        s.fx.text(sx, sy - 40, 'BUMP!', { color: '#fed7aa', size: 20, life: 0.7 });
      } else if (e.type === 'draft') {
        s.award(15 * L, sx, sy + 10, { chain: true, color: '#99f6e4', size: 18 });
        s.fx.text(W / 2, 250, 'SLIPSTREAM!', { color: '#ccfbf1', size: 24, life: 0.9 }); this.sfx.draft(); this.puff(20, '#99f6e4');
      } else if (e.type === 'chest') {
        const all = e.n === e.of;
        s.award(200 * L, sx + (e.k.x > p.x ? 50 : -50), sy - 30, { chain: true, color: '#fcd34d', size: 22 });
        s.fx.text(W / 2, 214, all ? `ALL THE TREASURE!  ${e.n}/${e.of}` : `TREASURE!  ${e.n}/${e.of}`, { color: '#fef3c7', size: all ? 26 : 22, life: 1.2 });
        if (all) { s.award(500 * L, W / 2, 300, { color: '#fde047', size: 24 }); s.fx.flash('#fde68a', 0.12); s.unlock('treasure'); }
        this.sfx.chest(all); this.puff(18, '#fcd34d');
      } else if (e.type === 'roll') {
        this.sfx.roll(e.n);
      } else if (e.type === 'trick') {
        const name = ['', 'BARREL ROLL', 'DOUBLE ROLL', 'TRIPLE ROLL'][e.rolls] || '', grab = e.grab > 0;
        const pts = Math.round((120 * e.rolls * e.rolls * (e.sketchy ? 0.5 : 1) + (grab ? 40 + 100 * Math.min(1.5, e.grab) : 0)) * L);
        s.award(pts, sx, sy - 60, { chain: true, color: '#f0abfc', size: 24 });
        s.fx.text(W / 2, 214, `${name}${name && grab ? ' + ' : ''}${grab ? 'SAIL GRAB' : ''}${e.sketchy ? '  (sketchy)' : '!'}`, { color: '#fae8ff', size: e.rolls > 1 ? 26 : 22, life: 1.2 });
        this.sfx.trick(e.rolls + (grab ? 1 : 0)); if (e.rolls) { this.puff(22, '#f5d0fe'); s.fx.shake(3, 0.15); s.unlock('roll'); }
      } else if (e.type === 'landBoost') {
        s.fx.text(sx, sy - 100, 'CLEAN LANDING: +SPEED', { color: '#99f6e4', size: 16, life: 0.9 }); this.sfx.landBoost();
      } else if (e.type === 'ice') {
        s.award(15 * L, sx, sy + 10, { chain: true, color: '#bae6fd', size: 18 });
        s.fx.text(sx, sy - 40, 'COOL!', { color: '#e0f2fe', size: 20, life: 0.7 }); this.sfx.chill(); this.frost(14);
      } else if (e.type === 'splash') {
        s.award(50 * L, sx, sy, { chain: true, color: '#7dd3fc', size: 22 });
        s.fx.text(W / 2, 230, 'OASIS!', { color: '#e0f2fe', size: 24, life: 1 }); this.sfx.splash(); this.puff(40, '#7dd3fc'); s.fx.flash('#bae6fd', 0.12);
      } else if (e.type === 'shade') {
        this.sfx.shade();
      } else if (e.type === 'hot') {
        s.fx.text(W / 2, 250, 'TOO HOT!  Find ice or shade', { color: '#fed7aa', size: 20, life: 1.4 }); this.sfx.sizzle();
      } else if (e.type === 'sink') {
        s.resetCombo(); this.sfx.sink(); s.fx.text(sx, sy - 40, 'QUICKSAND!', { color: '#fed7aa', size: 24, life: 1 });
      } else if (e.type === 'free') {
        this.sfx.free();
      } else if (e.type === 'arch') {
        s.award(30 * L, sx, sy - 20, { chain: true, color: '#fde68a', size: 20 });
        s.fx.text(W / 2, 250, 'THROUGH THE ARCH!', { color: '#fef3c7', size: 20, life: 1 }); this.sfx.arch();
      } else if (e.type === 'wake') {
        this.sfx.scuttle(clamp((e.q.x - p.x) / 10, -1, 1));
      } else if (e.type === 'stir') {
        this.sfx.rumble(e.w.side);
        s.fx.text(W / 2 + e.w.side * 120, 236, e.w.side > 0 ? 'WORM ▶' : '◀ WORM', { color: '#fed7aa', size: 22, life: 1.4 });
      } else if (e.type === 'erupt') {
        this.sfx.roar(e.w.side); s.fx.shake(6, 0.4);
      } else if (e.type === 'dodge') {
        s.award((e.close ? 50 : 25) * L, sx + e.w.side * -50, sy - 20, { chain: true, color: '#fde68a', size: 20 });
        if (e.close) s.fx.text(W / 2, 250, 'CLOSE ONE!', { color: '#fef3c7', size: 20, life: 1 });
        this.sfx.dodge(-e.w.side * 0.6);
      } else if (e.type === 'gate') {
        const left = Math.max(0, e.left);
        s.award(Math.round((50 + 10 * left) * L), W / 2, 230, { color: '#86efac', size: 22 });
        s.fx.text(W / 2, 190, `CHECKPOINT  +${e.added.toFixed(1)} s`, { color: '#dcfce7', size: 24, life: 1.4 });
        this.sfx.gate(); s.fx.flash('#fef3c7', 0.15); this.lastTick = 99;
      } else if (e.type === 'finish') {
        const left = Math.max(0, e.left);
        s.award(Math.round((100 + 20 * left) * L), W / 2, 260, { color: '#86efac', size: 24 });
        s.fx.text(W / 2, 220, `${left.toFixed(1)} s to spare`, { color: '#fef3c7', size: 20, life: 1.4 });
        if (sim.spins === 0 && s.lives >= this.livesAtStart) { s.award(300 * L, W / 2, 310, { color: '#fde047', size: 22 }); s.unlock('clean'); }
        if (sim.peak <= HOT) s.unlock('cool');
        if (this.course.worms.length && !this.wormHit) s.unlock('worms');
        s.unlock('first');
        if (sim.rivals.length && sim.place() === 1) s.unlock('winner');   // ahead of every rival skiff over the line
        if (L >= FINAL_LEVEL) s.unlock('crossed');
        this.sfx.finish();
        this.arrive = ARRIVE_T; this.arrived = true;
        return;
      } else if (e.type === 'timeout') {
        s.fx.flash('#7f1d1d', 0.3); s.fx.shake(8, 0.4); this.sfx.timeout();
        s.fx.text(W / 2, 260, "TIME'S UP!", { color: '#fecaca', size: 30, life: 1.4 });
        return s.hurt();
      }
    }
    // a little for every 100 m covered
    const hundreds = Math.floor(p.z / 100);
    if (hundreds > this.paid) { this.paid = hundreds; s.award(10 * L, W - 70, 120, { color: '#fef3c7', size: 16 }); }
    // the clock's last five seconds tick
    if (!this.bonus) { const sec = Math.ceil(sim.clock); if (sec < this.lastTick && sec <= 5 && sec > 0) this.sfx.tick(sec <= 3); this.lastTick = sec; }
    this.soundscape(dt);
    // a sandstorm coming: a warning (once a storm), and which way its wind blows
    for (const q of this.course.storms || []) if (q.z0 > p.z && q.z0 - p.z < 160 && !this.warned.has(q)) {
      this.warned.add(q); this.sfx.gust(0.8, Math.sign(q.wind));
      s.fx.text(W / 2, 250, `SANDSTORM AHEAD  ${q.wind > 0 ? 'WIND ▶' : '◀ WIND'}`, { color: '#fed7aa', size: 20, life: 1.6 });
    }
    // melting: drips off him in the heat, steam when he is too hot
    const heat = p.heat || 0;
    if (heat > 0.4 && Math.random() < (heat - 0.4) * 0.6) this.dust.push({ x: W / 2 + (Math.random() - 0.5) * 50, y: SLED_Y - 60 - Math.random() * 30, vx: (Math.random() - 0.5) * 30, vy: 20, r: 1.6 + Math.random() * 1.6, life: 0.5, col: '#7dd3fc' });
    if (heat > HOT && Math.random() < 0.25) this.dust.push({ x: W / 2 + (Math.random() - 0.5) * 40, y: SLED_Y - 110, vx: (Math.random() - 0.5) * 40, vy: -120 - Math.random() * 60, r: 4 + Math.random() * 5, life: 0.6, col: 'rgba(255,255,255,0.7)', up: true });
    if (heat > HOT && Math.floor(this.t * 1.2) !== Math.floor((this.t - dt) * 1.2)) this.sfx.sizzle();
    // sand thrown up by the wheels
    if (!p.air && p.spinT <= 0 && Math.random() < 0.5) this.dust.push({ x: W / 2 + (Math.random() < 0.5 ? -1 : 1) * (36 + Math.random() * 10), y: SLED_Y - 4, vx: (Math.random() - 0.5) * 80, vy: -40 - Math.random() * 90 - p.v * 2, r: 2 + Math.random() * 4, life: 0.5, col: '#f1d5a3' });
    this.drift(dt);
  }
  /** The camera follows the skiff: across at once, up and down a little behind (so a flight lifts the view). */
  follow(dt) {
    const p = this.sim.p, ground = groundAt(this.course, p.z), want = (p.air ? lerp(ground, p.y, 0.6) : p.y) + CAM_H;
    this.camX += (p.x - this.camX) * Math.min(1, 9 * dt);
    this.camY += (want - this.camY) * Math.min(1, 7 * dt);
  }
  /** Sparkles of frost around him (for the eye only). */
  frost(n) { for (let i = 0; i < n; i++) this.dust.push({ x: W / 2 + (Math.random() - 0.5) * 70, y: SLED_Y - 60 - Math.random() * 50, vx: (Math.random() - 0.5) * 160, vy: -40 - Math.random() * 120, r: 2 + Math.random() * 3, life: 0.6, col: '#e0f2fe', up: true }); }
  /** A cloud of sand around the skiff (for the eye only). */
  puff(n, col) { for (let i = 0; i < n; i++) this.dust.push({ x: W / 2 + (Math.random() - 0.5) * 90, y: SLED_Y - 10, vx: (Math.random() - 0.5) * 260, vy: -60 - Math.random() * 220, r: 3 + Math.random() * 6, life: 0.7, col }); }
  /** The sounds that never stop: the wheels on the sand, the wind in the sail; and the tune's tempo,
   *  which rises as the clock runs down. */
  soundscape(dt) {
    const s = this.s, sim = this.sim, p = sim.p, k = clamp(p.v / 45, 0, 1), urgent = this.bonus ? 0 : clamp(1 - sim.clock / 10, 0, 1);
    this.loopT += dt;
    const beat = Math.floor(this.loopT / 0.13), was = Math.floor((this.loopT - dt) / 0.13);
    if (beat !== was) {
      if (!p.air && p.spinT <= 0) this.sfx.wheels(k);
      if (beat % 3 === 0 && (p.tuck || p.air)) this.sfx.sail(k);
      const storm = this.course.storms?.length ? stormAt(this.course, p.z).k : 0;
      if (storm > 0.05 && beat % 3 === 1) this.sfx.gust(storm, Math.sign(windAt(this.course, p.z)));
      const bpm = tune.bpm * (1 + (this.level - 1) * 0.012) * (1 + 0.15 * urgent);
      if (Math.abs(bpm - this.bpm) > 1.5) { this.bpm = bpm; s.sound.setTempo(bpm); }
    }
    const dir = Math.sign(Math.round(p.vx / 6));
    if (dir !== this.lastDir) { if (dir && !p.air && p.spinT <= 0) this.sfx.carve(dir * 0.7); this.lastDir = dir; }
  }
  idle(dt) { this.t += dt; this.drift(dt); }
  drift(dt) {
    for (const c of this.dust) { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += (c.up ? 60 : 420) * dt; c.life -= dt; }
    if (this.dust.length) this.dust = this.dust.filter((c) => c.life > 0);
  }

  // ── Drawing ──────────────────────────────────────────────────
  /** Screen position and scale of a point (x across, y up, z along the course). */
  project(x, y, z) {
    const p = this.sim.p, d = z - (p.z - BACK);
    if (d < 0.9) return null;
    const sc = F / d, bend = this.course.bend;
    return [W / 2 + (x + bendAt(bend, z) - bendAt(bend, p.z) - this.camX) * sc, HORIZON + (this.camY - y) * sc, sc, d];
  }
  /** How far up the picture the sand in front of z hides things (things standing at z are drawn only above it). */
  clipAt(z) {
    const c = this.clips; let lo = 0, hi = c.length - 1;
    if (!c.length || z < c[0][0]) return 1e9;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (c[m][0] <= z) lo = m; else hi = m - 1; }
    return c[lo][1];
  }

  render(ctx) {
    const s = this.s, sim = this.sim, p = sim.p, band = s.bands?.bottom || 0, bottom = H + band;
    this.measureDust();
    this.drawSky(ctx, bottom);
    this.drawSand(ctx, bottom);
    // everything standing on the sand, far to near, each hidden behind the dunes in front of it
    const c = this.course, z0 = p.z - BACK + 1.2, z1 = p.z + FAR, list = [];
    for (const o of c.obstacles) { if (o.z < z0) continue; if (o.z > z1) break; list.push({ z: o.z, kind: o.kind, o }); }
    for (let k = Math.ceil(z0 / 12); k * 12 < z1; k++) for (const side of [-1, 1]) list.push({ z: k * 12, kind: 'post', x: side * (HALF + 0.4), k });
    for (const k of c.crystals) { if (k.z < z0) continue; if (k.z > z1) break; if (!k.got) list.push({ z: k.z, kind: 'crystal', k }); }
    for (const b of c.ice) { if (b.z < z0) continue; if (b.z > z1) break; if (!b.got) list.push({ z: b.z, kind: 'ice', b }); }
    for (const q of c.pads || []) if (q.z + q.l > z0 && q.z < z1) list.push({ z: Math.min(q.z + q.l, z1), kind: 'pad', q });
    for (const k of c.chests || []) if (!k.got && k.z > z0 && k.z < z1) list.push({ z: k.z, kind: 'chest', x: k.x, k });
    for (const q of sim.rivals) if (q.z > z0 && q.z < z1 && Math.abs(q.z - p.z) > 0.01) list.push({ z: q.z, kind: 'rival', x: q.x, q });
    for (const q of c.spires) if (q.z1 > z0 && q.z0 < z1) { list.push({ z: q.z1, kind: 'shadow', q }); if (q.z > z0) list.push({ z: q.z, kind: 'spire', q }); }
    for (const q of c.pits) if (q.z + q.l > z0 && q.z < z1) list.push({ z: Math.min(q.z + q.l, z1), kind: 'pit', q });
    for (const w of c.walls) if (w.z > z0 && w.z < z1) list.push({ z: w.z, kind: 'wall', w });
    for (const w of c.worms) if (w.z > z0 && w.z < z1 && w.state !== 'hidden' && w.state !== 'gone') list.push({ z: w.z, kind: 'worm', w });
    for (const q of c.scorpions) if (q.z > z0 && q.z < z1 && (q.state === 'walk' || q.state === 'flee')) list.push({ z: q.z, kind: 'scorpion', x: q.x, q });
    for (const q of c.oases) if (q.z + q.l > z0 && q.z < z1) {
      list.push({ z: Math.min(q.z + q.l, z1), kind: 'pool', q });
      for (let i = 0; i < 3; i++) { const z = q.z + q.l * (0.15 + 0.35 * i); if (z > z0) list.push({ z, kind: 'palm', x: q.x + (q.x > 0 ? 1 : -1) * (q.w + 1.4 + (i % 2) * 1.2), v: i % 2, small: true }); }
    }
    if (!c.bonus) {
      for (const g of c.gates) if (g.z > z0 && g.z < z1) list.push({ z: g.z, kind: 'gate', g, done: sim.gate >= c.gates.indexOf(g) });
      if (c.len > z0 && c.len < z1) list.push({ z: c.len, kind: 'finish' });
      for (let i = 0; i < 10; i++) { const z = c.len + 18 + i * 9; if (z > z0 && z < z1) list.push({ z, kind: 'palm', x: (i % 2 ? 1 : -1) * (5 + hash(i * 7) * 6), v: i % 2 }); }
      if (c.len + 30 > z0 && c.len + 30 < z1) list.push({ z: c.len + 30, kind: 'finishPool' });
    }
    list.push({ z: p.z, kind: 'skiff' });
    list.sort((a, b) => b.z - a.z);
    for (const it of list) {
      if (it.kind === 'skiff') { this.drawSkiffNow(ctx); continue; }
      const clip = this.clipAt(it.z), q = this.project(it.x ?? (it.o ? it.o.x : it.k && it.k.x != null ? it.k.x : 0), groundAt(c, it.z), it.z);
      if (!q || q[1] - 2 > clip + 400) continue;
      const hidden = q[1] > clip;
      if (hidden) { ctx.save(); ctx.beginPath(); ctx.rect(0, -2000, W, clip + 2000); ctx.clip(); }
      ctx.globalAlpha = clamp((FAR - q[3]) / 50, 0, 1) * (1 - this.fogAt(it.z));
      if (it.kind === 'rock' || it.kind === 'cactus') this.drawThing(ctx, it.o, q);
      else if (it.kind === 'pillar' || it.kind === 'column') this.drawRuin(ctx, it.o, q);
      else if (it.kind === 'post') this.drawPost(ctx, q, it.k);
      else if (it.kind === 'crystal') this.drawCrystal(ctx, it.k);
      else if (it.kind === 'gate') this.drawGate(ctx, it.z, it.done ? '#86efac' : '#fde047', it.done ? '✓' : 'CHECKPOINT');
      else if (it.kind === 'finish') this.drawGate(ctx, it.z, '#ffffff', 'FINISH', true);
      else if (it.kind === 'palm') { const [x, y, sc] = this.project(it.x, groundAt(c, it.z), it.z) || q; const hh = (it.small ? 6.5 : 9) * sc, w = hh * 0.66; ctx.drawImage(this.palmArt[it.v], x - w / 2, y - hh, w, hh); }
      else if (it.kind === 'ice') this.drawIce(ctx, it.b);
      else if (it.kind === 'spire') { const [x, y, sc] = this.project(it.q.x, groundAt(c, it.q.z), it.q.z) || q; const hh = 15 * sc, w = hh * 0.375; if (x > -w && x < W + w) ctx.drawImage(this.spireArt[Math.floor(it.q.z) % 2], x - w / 2, y - hh, w, hh); }
      else if (it.kind === 'shadow') this.drawShadow(ctx, it.q, z0);
      else if (it.kind === 'pool') this.drawPool(ctx, it.q, z0);
      else if (it.kind === 'pit') this.drawPit(ctx, it.q, z0);
      else if (it.kind === 'pad') this.drawPad(ctx, it.q, z0);
      else if (it.kind === 'rival') this.drawRival(ctx, it.q, q);
      else if (it.kind === 'chest') this.drawChest(ctx, q);
      else if (it.kind === 'wall') this.drawWall(ctx, it.w);
      else if (it.kind === 'worm') this.drawWorm(ctx, it.w);
      else if (it.kind === 'scorpion') this.drawScorpion(ctx, it.q, q);
      else if (it.kind === 'finishPool') { const [x, y, sc] = q; ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.ellipse(x, y, 9 * sc, 1.6 * sc, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(x - 2 * sc, y - 0.3 * sc, 4 * sc, 0.4 * sc, 0, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
      if (hidden) ctx.restore();
    }
    // sand in the air
    for (const d of this.dust) { ctx.globalAlpha = clamp(d.life * 1.8, 0, 1) * 0.8; ctx.fillStyle = d.col; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    this.drawHaze(ctx);
    this.drawStorm(ctx, bottom);
    if ((p.heat || 0) > HOT) {                            // too hot: the picture glows
      const k = ((p.heat - HOT) / (1 - HOT)) * (0.75 + 0.25 * Math.sin(this.t * 6)), g = ctx.createRadialGradient(W / 2, SLED_Y - 80, 120, W / 2, SLED_Y - 80, 520);
      g.addColorStop(0, 'rgba(255,120,20,0)'); g.addColorStop(1, `rgba(255,90,20,${0.35 * k})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, bottom);
    }
    if (this.sky === SKIES.dusk) {                         // the dark closing in at the edges
      const g = ctx.createRadialGradient(W / 2, SLED_Y - 80, 160, W / 2, SLED_Y - 80, 560);
      g.addColorStop(0, 'rgba(6,6,24,0)'); g.addColorStop(1, 'rgba(6,6,24,0.5)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, bottom);
    }
    this.drawHud(ctx);
    if (this.touchUI()) this.drawButtons(ctx);
  }

  /** The sky, the sun, and the mesas on the far side of the desert. */
  drawSky(ctx, bottom) {
    const sky = this.sky, p = this.sim.p, top = -(this.s.bands?.top || 0);
    let g = ctx.createLinearGradient(0, top, 0, HORIZON);
    g.addColorStop(0, sky.sky[0]); g.addColorStop(0.65, sky.sky[1]); g.addColorStop(1, sky.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, top, W, HORIZON - top + 2);
    const pan = (bendAt(this.course.bend, p.z) + this.camX) * 1.2;
    // the sun, with a glare
    const sx = W * 0.72 - pan * 0.15, sy = sky === SKIES.sunset || sky === SKIES.dusk ? HORIZON - 40 : 90;
    g = ctx.createRadialGradient(sx, sy, 10, sx, sy, 120); g.addColorStop(0, 'rgba(255,255,230,0.85)'); g.addColorStop(1, 'rgba(255,255,230,0)');
    ctx.fillStyle = g; ctx.fillRect(sx - 120, sy - 120, 240, 240);
    ctx.fillStyle = sky.sun; ctx.beginPath(); ctx.arc(sx, sy, 26, 0, TAU); ctx.fill();
    if (sky === SKIES.dusk) { ctx.fillStyle = '#ffffff'; for (let i = 0; i < 46; i++) { const a = hash(i * 31 + 3), b = hash(i * 17 + 9); ctx.globalAlpha = 0.3 + 0.6 * hash(i + Math.floor(this.t * 2 + a * 9)); ctx.fillRect(a * W, top + b * (HORIZON - top - 80), 1.6, 1.6); } ctx.globalAlpha = 1; }
    // mesas and buttes far away, flat-topped, sliding as the course winds
    for (let layer = 0; layer < 2; layer++) {
      ctx.fillStyle = sky.mesa[layer]; ctx.beginPath(); ctx.moveTo(0, HORIZON + 1);
      const sp = 0.25 + layer * 0.35, step = 90;
      for (let i = -1; i <= 7; i++) {
        const k = Math.floor(pan * sp / step) + i, x = i * step - ((pan * sp) % step) + layer * 40, h = hash(k * 13 + layer * 71), hh = 14 + h * (36 - layer * 12);
        if (h < 0.35) { ctx.lineTo(x, HORIZON + 1); continue; }
        ctx.lineTo(x, HORIZON + 1); ctx.lineTo(x + 8, HORIZON - hh); ctx.lineTo(x + 30 + h * 30, HORIZON - hh); ctx.lineTo(x + 40 + h * 30, HORIZON + 1);
      }
      ctx.lineTo(W, HORIZON + 1); ctx.closePath(); ctx.fill();
    }
    // far dunes on the horizon
    ctx.fillStyle = mix(sky.dune, sky.haze, 0.45); ctx.beginPath(); ctx.moveTo(0, HORIZON + 2);
    for (let x = 0; x <= W + 10; x += 10) ctx.lineTo(x, HORIZON + 1 - 6 * Math.abs(Math.sin((x + pan * 0.9) / 60)) - 3 * Math.sin((x + pan * 0.9) / 23));
    ctx.lineTo(W, HORIZON + 2); ctx.closePath(); ctx.fill();
    // the desert floor beyond the drawn sand
    g = ctx.createLinearGradient(0, HORIZON, 0, bottom);
    g.addColorStop(0, mix(sky.haze, sky.sand[0], 0.3)); g.addColorStop(1, mix(sky.sand[0], sky.sand[1], 0.5));
    ctx.fillStyle = g; ctx.fillRect(0, HORIZON, W, bottom - HORIZON);
    // a sandstorm between you and the horizon: the sky gone to dust
    const dust = this.fogAt(p.z + FAR);
    if (dust > 0.01) { ctx.fillStyle = `rgba(${DUST.join(',')},${(0.85 * dust).toFixed(3)})`; ctx.fillRect(0, top, W, bottom - top); }
  }

  /** The sand, from the skiff out to FAR: strips of it, near to far, each drawn only where the sand in
   *  front of it does not hide it (so a dune's crest hides the trough behind it). The course is the
   *  firmer band between the posts. */
  drawSand(ctx, bottom) {
    const sim = this.sim, p = sim.p, c = this.course, sky = this.sky, camZ = p.z - BACK;
    const at = (z) => { const q = this.project(0, groundAt(c, z), z); return { y: q[1], l: q[0] - HALF * q[2], r: q[0] + HALF * q[2], d: q[3] }; };
    let zA = camZ + 1.0, A = at(zA), maxY = bottom + 2;
    this.clips = [];
    while (zA < p.z + FAR) {
      const step = A.d < 30 ? 1 : A.d < 90 ? 2 : 4, zB = zA + step, B = at(zB);
      this.clips.push([zA, maxY]);
      if (B.y < maxY) {
        const yb = Math.min(A.y, maxY);
        if (yb > B.y + 0.01) {
          const fog = clamp((B.d - 20) / (FAR - 20), 0, 1) * 0.85, stripe = Math.floor(zA / 5) & 1;
          const dust = this.fogAt(zB) * 0.95;                    // (a sandstorm between you and this sand)
          ctx.fillStyle = mix(mixA(sky.sand[stripe], sky.haze, fog), DUST, dust); ctx.fillRect(0, B.y, W, yb - B.y + 0.8);
          const t = A.y > B.y ? (yb - B.y) / (A.y - B.y) : 1, xl = B.l + (A.l - B.l) * t, xr = B.r + (A.r - B.r) * t;
          ctx.fillStyle = mix(mixA(sky.course[stripe], sky.haze, fog), DUST, dust);
          ctx.beginPath(); ctx.moveTo(B.l, B.y); ctx.lineTo(B.r, B.y); ctx.lineTo(xr, yb + 0.8); ctx.lineTo(xl, yb + 0.8); ctx.closePath(); ctx.fill();
          // the edges of the course: a line of darker, churned sand
          const ew = Math.max(1, 0.35 * F / B.d);
          ctx.fillStyle = mix(mixA([150, 92, 52], sky.haze, fog), DUST, dust);
          ctx.beginPath(); ctx.moveTo(B.l - ew, B.y); ctx.lineTo(B.l, B.y); ctx.lineTo(xl, yb + 0.8); ctx.lineTo(xl - ew * 1.4, yb + 0.8); ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.moveTo(B.r, B.y); ctx.lineTo(B.r + ew, B.y); ctx.lineTo(xr + ew * 1.4, yb + 0.8); ctx.lineTo(xr, yb + 0.8); ctx.closePath(); ctx.fill();
          // ripples in the sand, rushing towards you (they are what make the speed visible)
          if (B.d < 120 && ((Math.floor(zA / 2.5) % 3) + 3) % 3 === 0) {
            ctx.strokeStyle = `rgba(120,70,30,${0.12 * (1 - B.d / 120)})`; ctx.lineWidth = Math.max(1, 0.12 * F / B.d);
            ctx.beginPath(); ctx.moveTo(0, (B.y + yb) / 2); ctx.lineTo(xl, (B.y + yb) / 2); ctx.moveTo(xr, (B.y + yb) / 2); ctx.lineTo(W, (B.y + yb) / 2); ctx.stroke();
          }
        }
        maxY = B.y;
      }
      zA = zB; A = B;
    }
    this.clips.push([zA, maxY]);
  }

  /** A flat shape on the sand, from z0 to z1 between x0 and x1 (both may change along it). */
  groundQuad(ctx, za, zb, xa0, xa1, xb0, xb1) {
    const c = this.course, a0 = this.project(xa0, groundAt(c, za), za), a1 = this.project(xa1, groundAt(c, za), za), b0 = this.project(xb0, groundAt(c, zb), zb), b1 = this.project(xb1, groundAt(c, zb), zb);
    if (!a0 || !a1 || !b0 || !b1) return false;
    ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.lineTo(b1[0], b1[1]); ctx.lineTo(b0[0], b0[1]); ctx.closePath();
    return true;
  }
  /** A spire's shadow lying across the course: cool to ride through. */
  drawShadow(ctx, q, zNear) {
    const za = Math.max(q.z0, zNear + 0.2), x0 = q.side > 0 ? HALF + 1 : -HALF - 1, x1 = q.side > 0 ? HALF - q.w : -HALF + q.w;
    if (za >= q.z1) return;
    ctx.fillStyle = 'rgba(60,24,50,0.42)';
    const edge = (z) => x1 + (q.side > 0 ? -1 : 1) * 2.5 * Math.sin(Math.PI * (z - q.z0) / (q.z1 - q.z0));      // (rounded, like a pillar's shadow)
    for (let z = za; z < q.z1; z += 2) {                  // (in pieces, so it lies over the dunes)
      const zb = Math.min(q.z1, z + 2);
      if (this.groundQuad(ctx, z, zb, x0, edge(z), x0, edge(zb))) ctx.fill();
    }
  }
  /** An oasis: a pool of blue water with a rim of wet sand. */
  drawPool(ctx, q, zNear) {
    const za = Math.max(q.z, zNear + 0.2), zb = q.z + q.l;
    if (za >= zb) return;
    const shape = (k, col) => {
      ctx.fillStyle = col;
      for (let z = za; z < zb; z += 2) {
        const z2 = Math.min(zb, z + 2), f = (t) => Math.sqrt(Math.max(0, 1 - ((t - q.z) / q.l * 2 - 1) ** 2)) * q.w * k;
        if (this.groundQuad(ctx, z, z2, q.x - f(z), q.x + f(z), q.x - f(z2), q.x + f(z2))) ctx.fill();
      }
    };
    shape(1.35, 'rgba(140,90,50,0.45)');
    shape(1, '#38bdf8');
    shape(0.55, 'rgba(186,230,253,0.55)');
  }
  /** A quicksand pit: dark wet sand with a paler rim, slow rings turning in it and bubbles popping. */
  drawPit(ctx, q, zNear) {
    const za = Math.max(q.z, zNear + 0.2), zb = q.z + q.l;
    if (za >= zb) return;
    const c = this.course, x0 = Math.max(q.x0, -EDGE - 8), x1 = Math.min(q.x1, EDGE + 8);
    const layer = (inset, col) => {
      ctx.fillStyle = col;
      for (let z = za; z < zb; z += 1) {
        const z2 = Math.min(zb, z + 1), e = (t) => inset + 0.9 * (1 - Math.sin(Math.PI * clamp((t - q.z) / q.l, 0, 1)));
        if (this.groundQuad(ctx, z, z2, x0 + e(z), x1 - e(z), x0 + e(z2), x1 - e(z2))) ctx.fill();
      }
    };
    layer(-0.5, 'rgba(160,104,52,0.5)'); layer(0.4, 'rgba(104,62,28,0.78)'); layer(1.6, 'rgba(132,84,40,0.6)');
    if (q.z + q.l / 2 < zNear + 1) return;
    const n = Math.max(1, Math.round((x1 - x0) / 7)), cz = q.z + q.l / 2;
    ctx.strokeStyle = 'rgba(58,32,12,0.6)'; ctx.lineWidth = 1.5;
    for (let k = 0; k < n; k++) {
      const x = x0 + (k + 0.5) * (x1 - x0) / n, p = this.project(x, groundAt(c, cz), cz);
      if (!p || p[0] < -60 || p[0] > W + 60) continue;
      for (let r = 0; r < 2; r++) { const rr = (0.6 + r + (this.t * 0.5 + k * 0.37) % 1) * 0.8 * p[2]; ctx.beginPath(); ctx.ellipse(p[0], p[1], rr, rr * 0.2, 0, 0, TAU); ctx.stroke(); }
    }
    ctx.fillStyle = 'rgba(186,140,90,0.9)';                 // bubbles
    for (let k = 0; k < 2 * n + 1; k++) {
      const ph = (this.t * 0.8 + hash(k * 13 + (q.z | 0))) % 1, x = x0 + 1.5 + hash(k * 7 + (q.z | 0)) * (x1 - x0 - 3), z = q.z + 1.5 + hash(k * 29 + (q.z | 0)) * (q.l - 3), p = this.project(x, groundAt(c, z), z);
      if (!p || z < zNear + 1) continue;
      ctx.beginPath(); ctx.ellipse(p[0], p[1], ph * 0.25 * p[2], ph * 0.12 * p[2], 0, 0, TAU); ctx.fill();
    }
    if (q.wide && this.level <= 11) { const p = this.project(this.sim.p.x, groundAt(c, q.z), q.z); if (p && p[3] < 60 && p[3] > 6) this.jumpSign(ctx, p[0], p[1] - 3 * p[2]); }
  }
  /** A boost pad: a strip of glassy wind-polished sand on the safe line, its arrows racing forward
   *  (dimmed once ridden). Ride over it for a burst of speed. */
  drawPad(ctx, q, zNear) {
    const za = Math.max(q.z, zNear + 0.2), zb = q.z + q.l;
    if (za >= zb) return;
    const used = q.used, a = used ? 0.35 : 1;
    ctx.fillStyle = `rgba(20,184,166,${(0.55 * a).toFixed(3)})`;
    if (this.groundQuad(ctx, za, zb, q.x - PAD_W, q.x + PAD_W, q.x - PAD_W, q.x + PAD_W)) ctx.fill();
    ctx.fillStyle = `rgba(204,251,241,${(0.85 * a).toFixed(3)})`;
    const run = (this.t * 9) % 2.5;                                        // the arrows race forward
    for (let z = q.z + run; z < zb - 1.2; z += 2.5) {
      if (z < za) continue;
      const z2 = Math.min(zb, z + 1.1), m = (z2 - z) / 1.1;
      // a chevron pointing up the course: two quads meeting at the middle
      if (this.groundQuad(ctx, z, z2, q.x - PAD_W * 0.8, q.x - PAD_W * 0.8 + 0.5, q.x - 0.25 * m, q.x + 0.25 * m)) ctx.fill();
      if (this.groundQuad(ctx, z, z2, q.x + PAD_W * 0.8 - 0.5, q.x + PAD_W * 0.8, q.x - 0.25 * m, q.x + 0.25 * m)) ctx.fill();
    }
  }
  /** A ruined wall right across the course, with an arch on the safe line (and a hole wherever a skiff burst through). */
  drawWall(ctx, w) {
    const c = this.course, g = groundAt(c, w.z), a = this.project(w.x - w.half, g, w.z), b = this.project(w.x + w.half, g, w.z);
    if (!a || !b) return;
    const sc = a[2], h = WALL_H * sc, y0 = a[1], top = (x) => h * (0.72 + 0.28 * hash(Math.floor(x * 1.3) + 911)), ink = Math.max(1.5, 0.08 * sc);
    const piece = (xa, xb) => {
      const pa = this.project(xa, g, w.z), pb = this.project(xb, g, w.z);
      if (!pa || !pb || pb[0] < -10 || pa[0] > W + 10) return;
      const outline = () => {
        ctx.beginPath(); ctx.moveTo(pa[0], y0);
        for (let x = xa; x < xb; x += 0.75) { const p = this.project(x, g, w.z); ctx.lineTo(p[0], y0 - top(x)); }
        ctx.lineTo(pb[0], y0 - top(xb)); ctx.lineTo(pb[0], y0); ctx.closePath();
      };
      outline(); ctx.fillStyle = STONE.lit; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = 'rgba(214,160,100,0.6)'; ctx.fillRect(pa[0], y0 - h * 0.16, pb[0] - pa[0], h * 0.16);    // sand blown up against it
      ctx.strokeStyle = STONE.line; ctx.lineWidth = Math.max(1, 0.05 * sc);
      const rows = 6;
      for (let k = 1; k < rows; k++) { ctx.beginPath(); ctx.moveTo(pa[0], y0 - h * k / rows); ctx.lineTo(pb[0], y0 - h * k / rows); ctx.stroke(); }
      for (let k = 0; k < rows; k++) for (let x = Math.ceil(xa / 1.5) * 1.5 + (k % 2) * 0.75; x < xb; x += 1.5) {
        const p = this.project(x, g, w.z); ctx.beginPath(); ctx.moveTo(p[0], y0 - h * k / rows); ctx.lineTo(p[0], y0 - h * (k + 1) / rows); ctx.stroke();
      }
      ctx.restore();
      outline(); ctx.strokeStyle = INK; ctx.lineWidth = ink; ctx.stroke();
    };
    // the old stone either side of the arch, with holes where skiffs have burst through
    const holes = [...w.broken].sort((p, q) => p - q), spans = [];
    let from = -EDGE - 8;
    for (const x of holes) if (x < w.x) { spans.push([from, Math.min(x - 1.2, w.x - w.half)]); from = x + 1.2; }
    spans.push([from, w.x - w.half]);
    from = w.x + w.half;
    for (const x of holes) if (x > w.x) { spans.push([from, x - 1.2]); from = x + 1.2; }
    spans.push([from, EDGE + 8]);
    for (const [xa, xb] of spans) if (xb > xa + 0.3) piece(xa, xb);
    for (const x of holes) for (let k = 0; k < 4; k++) {               // the rubble where it burst
      const p = this.project(x - 1.3 + k * 0.9, g, w.z - 0.6 + (k % 2) * 1.1);
      if (!p) continue;
      ctx.fillStyle = k % 2 ? STONE.shade : STONE.lit; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 0.15 * p[2], 0.42 * p[2], 0.28 * p[2], 0.3 * k, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, 0.05 * p[2]); ctx.stroke();
    }
    // the arch: two posts and a round top
    const pw = 0.9 * sc, ah = (WALL_H + 1.2) * sc;
    const mx = (a[0] + b[0]) / 2 - pw / 2, rx = (b[0] - a[0]) / 2 + pw / 2;
    ctx.beginPath(); ctx.ellipse(mx, y0 - ah, rx, rx * 0.45, 0, Math.PI, TAU); ctx.lineWidth = pw * 0.9 + 2 * ink; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = pw * 0.9; ctx.strokeStyle = STONE.base; ctx.stroke();
    for (const p of [a, b]) { ctx.fillStyle = STONE.base; ctx.fillRect(p[0] - pw, y0 - ah, pw, ah); ctx.fillStyle = STONE.shade; ctx.fillRect(p[0] - pw * 0.35, y0 - ah, pw * 0.35, ah); ctx.strokeStyle = INK; ctx.lineWidth = ink; ctx.strokeRect(p[0] - pw, y0 - ah, pw, ah); }
    ctx.fillStyle = STONE.dark; ctx.beginPath(); ctx.moveTo(mx - pw * 0.3, y0 - ah - rx * 0.45 - pw * 0.3); ctx.lineTo(mx + pw * 0.3, y0 - ah - rx * 0.45 - pw * 0.3); ctx.lineTo(mx + pw * 0.22, y0 - ah - rx * 0.45 + pw * 0.4); ctx.lineTo(mx - pw * 0.22, y0 - ah - rx * 0.45 + pw * 0.4); ctx.closePath(); ctx.fill();   // the keystone
    ctx.strokeStyle = INK; ctx.lineWidth = ink; ctx.stroke();
  }
  /** A standing pillar, or a fallen column lying on the sand. */
  drawRuin(ctx, o, q) {
    const [x, y, sc] = q;
    if (x < -200 || x > W + 200) return;
    if (o.kind === 'pillar' && !o.hit) {
      ctx.fillStyle = 'rgba(90,50,20,0.25)'; ctx.beginPath(); ctx.ellipse(x + o.r * sc * 0.6, y, o.r * sc * 1.8, o.r * sc * 0.4, 0, 0, TAU); ctx.fill();
      const hh = 5.8 * sc, w = hh * 0.27; ctx.drawImage(this.pillarArt[o.v], x - w / 2, y - hh, w, hh); return;
    }
    // lying down: a column across the sand (or a pillar knocked flat)
    const c = this.course, g = groundAt(c, o.z), half = o.kind === 'pillar' ? 2.6 : o.r, a = this.project(o.x - half, g, o.z), b = this.project(o.x + half, g, o.z);
    if (!a || !b) return;
    const r = 0.45 * sc;
    ctx.fillStyle = 'rgba(90,50,20,0.25)'; ctx.fillRect(a[0], a[1] - r * 0.3, b[0] - a[0], r * 0.6);
    ctx.fillStyle = STONE.lit; ctx.fillRect(a[0], a[1] - 2 * r, b[0] - a[0], 2 * r);
    ctx.fillStyle = STONE.shade; ctx.fillRect(a[0], a[1] - r * 0.8, b[0] - a[0], r * 0.8);
    ctx.strokeStyle = STONE.line; ctx.lineWidth = Math.max(1, 0.05 * sc); for (const k of [0.45, 1.1, 1.55]) { ctx.beginPath(); ctx.moveTo(a[0], a[1] - r * k); ctx.lineTo(b[0], b[1] - r * k); ctx.stroke(); }
    ctx.strokeStyle = '#05050a'; ctx.lineWidth = Math.max(1.5, 0.08 * sc); ctx.strokeRect(a[0], a[1] - 2 * r, b[0] - a[0], 2 * r);
    ctx.fillStyle = STONE.base; ctx.beginPath(); ctx.ellipse(b[0], b[1] - r, r * 0.35, r, 0, 0, TAU); ctx.fill(); ctx.stroke();
    if (o.kind === 'column' && !o.hit && this.level <= 8) { const d = o.z - this.sim.p.z; if (d > 4 && d < 30) this.jumpSign(ctx, (a[0] + b[0]) / 2, a[1] - 2 * r - 14); }
  }
  /** A scorpion scuttling across (it pops out of the sand first). */
  drawScorpion(ctx, q, at) {
    const [x, y, sc] = at, w = 2 * sc, h = w * 80 / 120, up = clamp(q.t / 0.3, 0, 1);
    if (x < -w || x > W + w) return;
    ctx.fillStyle = 'rgba(70,40,15,0.3)'; ctx.beginPath(); ctx.ellipse(x, y, w * 0.45, w * 0.08, 0, 0, TAU); ctx.fill();
    if (up < 1) { ctx.fillStyle = '#f3d19a'; ctx.beginPath(); ctx.ellipse(x, y, w * 0.5 * (1 - up * 0.5), w * 0.12, 0, 0, TAU); ctx.fill(); }      // the sand it pops out of
    ctx.save(); ctx.beginPath(); ctx.rect(x - w, y - h * 2, w * 2, h * 2 + 1); ctx.clip();
    ctx.translate(x, y + h * (1 - up)); if (q.dir < 0) ctx.scale(-1, 1);
    ctx.drawImage(this.scorpArt[Math.floor(this.t * (q.state === 'flee' ? 30 : 12) + q.z) % 2], -w / 2, -h * 0.96, w, h);
    ctx.restore();
  }
  /** A sand worm: a ripple racing across the sand towards where it will come up, then the worm itself
   *  bursting out, its head rearing over the near edge of its side of the course and its body arching
   *  away out past the dunes (and diving again). */
  drawWorm(ctx, w) {
    const c = this.course, g = groundAt(c, w.z), xh = w.x0 + w.side * WORM_R, far = w.side * (EDGE + 3);
    if (w.state === 'stir') {
      const k = clamp(w.t / (WORM_STIR - WORM_RISE), 0, 1), bx = far + (xh - far) * k;
      ctx.strokeStyle = 'rgba(150,100,50,0.55)'; ctx.lineWidth = 2; ctx.beginPath();          // the furrow behind it
      for (let i = 0; i <= 12; i++) { const x = far + (bx - far) * i / 12, p = this.project(x, g + 0.15 * Math.sin(i * 1.7 + this.t * 8), w.z); if (p) ctx.lineTo(p[0], p[1]); }
      ctx.stroke();
      const p = this.project(bx, g, w.z);
      if (!p) return;
      const r = 1.9 * p[2];
      ctx.fillStyle = '#f6d9a4'; ctx.beginPath(); ctx.ellipse(p[0], p[1], r, r * 0.42, 0, Math.PI, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(120,70,30,0.6)'; ctx.lineWidth = Math.max(1, 0.06 * p[2]); ctx.stroke();
      ctx.fillStyle = '#e8c48c'; for (let i = 0; i < 5; i++) { const a = this.t * 9 + i * 1.3; ctx.beginPath(); ctx.arc(p[0] + Math.cos(a) * r * 0.8, p[1] - r * 0.4 - Math.abs(Math.sin(a)) * r * 0.5, 0.12 * p[2], 0, TAU); ctx.fill(); }
      return;
    }
    const k = w.state === 'up' ? 1 - Math.pow(1 - clamp(w.t / 0.35, 0, 1), 3) : 1 - clamp(w.t / 0.6, 0, 1);
    if (k <= 0) return;
    const ink = (sc) => Math.max(1.5, 0.08 * sc), ring = (x, y, r, lit) => {
      const p = this.project(x, g + y, w.z);
      if (!p) return null;
      const R = r * p[2];
      ctx.fillStyle = lit ? WORM.skin : WORM.ring; ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, TAU); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = ink(p[2]); ctx.stroke();
      ctx.fillStyle = WORM.belly; ctx.beginPath(); ctx.ellipse(p[0] - w.side * R * 0.25, p[1] - R * 0.2, R * 0.35, R * 0.55, 0, 0, TAU); ctx.fill();
      return p;
    };
    // the sand it burst out of (behind it), then the worm, cut off at the sand
    const b = this.project(xh, g, w.z);
    if (!b) return;
    const mound = (from, to) => { ctx.fillStyle = '#f3d19a'; ctx.beginPath(); ctx.ellipse(b[0], b[1], 2.8 * b[2], 0.7 * b[2], 0, from, to); ctx.fill(); ctx.strokeStyle = 'rgba(120,70,30,0.5)'; ctx.lineWidth = Math.max(1, 0.05 * b[2]); ctx.stroke(); };
    mound(Math.PI, TAU);
    ctx.save(); ctx.beginPath(); ctx.rect(-W, -4000, 3 * W, b[1] + 4000); ctx.clip();
    // the body, arching away out past the dunes
    const n = 14;
    for (let i = n; i >= 1; i--) { const u = i / n, x = xh + (far - xh) * u, y = (3.2 * Math.sin(Math.PI * u) - 0.6) * k; if (y > -1.1) ring(x, y, 1.25, i % 2); }
    // the head, rearing up and leaning over the course
    const H = 6.5 * k, m = 9;
    let top = null;
    for (let i = 0; i <= m; i++) { const u = i / m, x = xh - w.side * 1.4 * u * u * k, y = H * u - 0.5, r = WORM_R * (1 - 0.15 * u); top = ring(x, y, r, i % 2 === 0) || top; }
    ctx.restore();
    mound(0, Math.PI);                                    // (the near lip of the hole)
    // its mouth, ringed with teeth, open towards you
    if (top && k > 0.5) {
      const R = WORM_R * 0.85 * top[2] * 0.82, cx = top[0], cy = top[1];
      ctx.fillStyle = WORM.mouth; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = ink(top[2]); ctx.stroke();
      ctx.fillStyle = WORM.throat; ctx.beginPath(); ctx.arc(cx, cy, R * 0.55 * (0.9 + 0.1 * Math.sin(this.t * 7)), 0, TAU); ctx.fill();
      ctx.fillStyle = WORM.tooth;
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + 0.2, ax = Math.cos(a), ay = Math.sin(a); ctx.beginPath(); ctx.moveTo(cx + ax * R * 0.98, cy + ay * R * 0.98); ctx.lineTo(cx + Math.cos(a + 0.22) * R * 0.98, cy + Math.sin(a + 0.22) * R * 0.98); ctx.lineTo(cx + ax * R * 0.62, cy + ay * R * 0.62); ctx.closePath(); ctx.fill(); }
    }
  }
  /** A red JUMP! (for the first few courses). */
  jumpSign(ctx, x, y, word = 'JUMP!') {
    ctx.font = '900 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = '#ffffff'; ctx.strokeText(word, x, y);
    ctx.fillStyle = '#dc2626'; ctx.fillText(word, x, y);
  }
  drawIce(ctx, b) {
    const q = this.project(b.x, b.y, b.z);
    if (!q) return;
    const [x, y, sc] = q, s = 1.1 * sc, bob = Math.sin(this.t * 3 + b.z) * 0.12 * sc;
    ctx.drawImage(this.iceArt, x - s / 2, y - s / 2 + bob, s, s);
  }
  /** A rock or a cactus, with its shadow; knocked over, it lies flat. */
  drawThing(ctx, o, q) {
    const [x, y, sc] = q;
    if (x < -160 || x > W + 160) return;
    ctx.fillStyle = 'rgba(90,50,20,0.25)'; ctx.beginPath(); ctx.ellipse(x + o.r * sc * 0.6, y, o.r * sc * 1.6, o.r * sc * 0.36, 0, 0, TAU); ctx.fill();
    if (o.kind === 'rock') { const w = o.r * 2.5 * sc * (o.hit ? 0.6 : 1), hh = w * (o.hit ? 0.45 : 0.78); ctx.drawImage(this.rockArt[o.v], x - w / 2, y - hh * 0.96, w, hh); return; }
    const hh = 4.6 * sc, w = hh * 0.55;
    if (o.hit) { ctx.save(); ctx.translate(x, y); ctx.rotate((o.v % 2 ? 1 : -1) * 1.45); ctx.globalAlpha *= 0.85; ctx.drawImage(this.cactusArt[o.v], -w * 0.35, -hh * 0.7, w * 0.7, hh * 0.7); ctx.restore(); }
    else ctx.drawImage(this.cactusArt[o.v], x - w / 2, y - hh, w, hh);
  }
  /** A course post: weathered wood with a red band. */
  drawPost(ctx, q, k) {
    const [x, y, sc] = q;
    if (x < -40 || x > W + 40) return;
    const hh = 1.7 * sc, w = Math.max(1.5, 0.22 * sc);
    ctx.fillStyle = '#7c4a21'; ctx.fillRect(x - w / 2, y - hh, w, hh);
    ctx.fillStyle = k % 2 ? '#ef4444' : '#ffffff'; ctx.fillRect(x - w / 2, y - hh, w, hh * 0.3);
  }
  drawCrystal(ctx, k) {
    const q = this.project(k.x, k.y, k.z);
    if (!q) return;
    const [x, y, sc] = q, r = Math.max(2, 0.42 * sc), bob = Math.sin(this.t * 4 + k.z) * 0.1 * sc;
    ctx.fillStyle = '#22d3ee'; ctx.beginPath(); ctx.moveTo(x, y - r * 1.35 + bob); ctx.lineTo(x + r, y + bob); ctx.lineTo(x, y + r * 1.35 + bob); ctx.lineTo(x - r, y + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#cffafe'; ctx.beginPath(); ctx.moveTo(x, y - r * 1.35 + bob); ctx.lineTo(x + r, y + bob); ctx.lineTo(x, y - r * 0.2 + bob); ctx.closePath(); ctx.fill();
  }
  /** A checkpoint (or the finish): two sandstone pillars and a banner across the course. */
  drawGate(ctx, z, col, word, finish = false) {
    const c = this.course, y0 = groundAt(c, z), a = this.project(-HALF - 0.6, y0, z), b = this.project(HALF + 0.6, y0, z);
    if (!a || !b) return;
    const sc = a[2], hh = 6.2 * sc, pw = 1.1 * sc;
    for (const q of [a, b]) {
      ctx.fillStyle = '#c2703d'; ctx.fillRect(q[0] - pw / 2, q[1] - hh, pw, hh);
      ctx.fillStyle = '#9a4f26'; ctx.fillRect(q[0], q[1] - hh, pw / 2, hh);
      ctx.fillStyle = '#e8a46b'; ctx.fillRect(q[0] - pw * 0.7, q[1] - hh - 0.4 * sc, pw * 1.4, 0.5 * sc);
    }
    const by = a[1] - hh + 0.4 * sc, bh = 1.3 * sc;
    if (finish) { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? '#111827' : '#ffffff'; ctx.fillRect(a[0] + (b[0] - a[0]) * i / 16, by + bh * j / 2, (b[0] - a[0]) / 16 + 0.5, bh / 2 + 0.5); } }
    else { ctx.fillStyle = col; ctx.fillRect(a[0], by, b[0] - a[0], bh); }
    if (sc > 4) {
      ctx.font = `900 ${Math.round(0.85 * sc)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (finish) { ctx.fillStyle = '#dc2626'; ctx.fillText(word, (a[0] + b[0]) / 2, by - 0.7 * sc); }
      else { ctx.fillStyle = '#1f2937'; ctx.fillText(word, (a[0] + b[0]) / 2, by + bh / 2 + 0.5); }
    }
  }
  /** The skiff, its shadow on the sand, and its lean. */
  drawSkiffNow(ctx) {
    const sim = this.sim, p = sim.p, c = this.course;
    const q = this.project(p.x, p.y, p.z), g = this.project(p.x, groundAt(c, p.z), p.z);
    if (!q || !g) return;
    const u = 1.45 * q[2] / 100;
    const up = Math.max(0, g[1] - q[1]);
    ctx.fillStyle = 'rgba(90,50,20,0.3)'; ctx.beginPath(); ctx.ellipse(g[0], g[1] + 2, 60 * u / (1 + up / 120), 9 * u / (1 + up / 120), 0, 0, TAU); ctx.fill();
    if (p.boost > 0) {                                     // boosted: streaks of wind racing past
      ctx.save(); ctx.strokeStyle = `rgba(204,251,241,${Math.min(0.7, p.boost).toFixed(3)})`; ctx.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const ph = (this.t * 3.2 + i * 0.37) % 1, sx = q[0] + (i - 3) * 26 * u * 1.6, sy = q[1] - 40 * u + ph * 120 * u;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + 26 * u); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save(); ctx.translate(q[0], q[1] + (p.sink || 0) * q[2] * 0.6);
    if (p.sand) { ctx.save(); ctx.beginPath(); ctx.rect(-400, -600, 800, 600 - (p.sink || 0) * q[2] * 0.1); ctx.clip(); }
    if (p.spinT > 0) { ctx.translate(0, -30 * u); ctx.rotate(Math.sin(p.spin) * 0.6); ctx.translate(0, 30 * u); }
    else ctx.rotate(clamp(p.vx * 0.02, -0.25, 0.25));
    if (p.roll > 0) { ctx.translate(0, -70 * u); ctx.rotate(p.rollDir * (p.roll % 1) * TAU); ctx.translate(0, 70 * u); }   // a barrel roll, round the middle of the skiff
    if (p.air && p.grab >= GRAB_MIN) {                    // a sail grab: the sail lit up
      ctx.save(); ctx.globalAlpha = 0.35 + 0.25 * Math.sin(this.t * 20); ctx.fillStyle = '#f5d0fe';
      ctx.beginPath(); ctx.ellipse(0, -110 * u, 46 * u, 70 * u, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
    if (p.safe > 0 && p.spinT <= 0 && Math.floor(this.t * 14) % 2) ctx.globalAlpha = 0.5;
    ctx.scale(u, u);
    drawSkiff(ctx, { t: this.t, lean: clamp(p.vx / 12, -1, 1), tuck: p.tuck, air: !!p.air, boost: false, heat: p.heat || 0 }, this.s.gold ? PAL.gold : PAL.ice);
    if (p.sand) ctx.restore();
    ctx.restore();
    if (p.sand) {                                         // the sand churning round the wheels
      ctx.strokeStyle = 'rgba(90,50,20,0.6)'; ctx.lineWidth = 2;
      for (let r = 1; r <= 2; r++) { const rr = (40 + r * 18 + (this.t * 30) % 18) * u; ctx.beginPath(); ctx.ellipse(g[0], g[1], rr, rr * 0.2, 0, 0, TAU); ctx.stroke(); }
    }
  }
  /** A rival on its skiff, with its sand plume; a wake of wind behind it while you ride in its slipstream. */
  drawRival(ctx, r, g) {
    const p = this.sim.p, q = this.project(r.x, r.y, r.z) || g, [x, y, sc] = q, u = 1.45 * sc / 100, look = RIVALS[r.id];
    if (x < -120 * u || x > W + 120 * u) return;
    const up = Math.max(0, g[1] - y);
    ctx.fillStyle = 'rgba(90,50,20,0.3)'; ctx.beginPath(); ctx.ellipse(g[0], g[1] + 2, 60 * u / (1 + up / 120), 9 * u / (1 + up / 120), 0, 0, TAU); ctx.fill();
    if (!r.air) {                                          // the sand it throws up
      ctx.fillStyle = 'rgba(243,209,154,0.35)';
      for (let i = 0; i < 4; i++) { const ph = (this.t * 2.4 + i * 0.25 + r.id * 0.3) % 1; ctx.beginPath(); ctx.arc(x + (i % 2 ? 40 : -40) * u + Math.sin(i * 7 + this.t) * 6 * u, y - 6 * u + ph * 10 * u, (8 + ph * 22) * u, 0, TAU); ctx.fill(); }
    }
    if (p.draft > 0 && r.z > p.z && Math.abs(r.x - p.x) < DRAFT_X) {     // its wake, pulling you on
      ctx.save(); ctx.strokeStyle = `rgba(153,246,228,${(0.25 + 0.5 * p.draft / DRAFT_T).toFixed(3)})`; ctx.lineWidth = Math.max(1.5, 3 * u);
      for (let i = -2; i <= 2; i++) { const ph = (this.t * 4 + i * 0.21) % 1; ctx.beginPath(); ctx.moveTo(x + i * 22 * u, y - (60 + ph * 40) * u); ctx.lineTo(x + i * 30 * u, y + (20 + ph * 60) * u); ctx.stroke(); }
      ctx.restore();
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(clamp(r.vx * 0.05, -0.2, 0.2)); ctx.scale(u, u);
    drawSkiff(ctx, { t: this.t + r.id * 0.7, lean: clamp(r.vx / 4, -1, 1), tuck: true, air: r.air, boost: false, heat: 0 }, look.pal);
    // its pennant at the masthead
    ctx.fillStyle = look.flag; ctx.strokeStyle = '#05050a'; ctx.lineWidth = 2;
    const fl = Math.sin(this.t * 8 + r.id) * 4;
    ctx.beginPath(); ctx.moveTo(0, -168); ctx.lineTo(-30, -160 + fl); ctx.lineTo(0, -152); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  /** How much sandstorm lies between the camera and each stretch ahead (metres of storm, weighed by how
   *  thick it is), so that fogAt(z) is how much of a thing at z the storm hides (0..1). */
  measureDust() {
    const c = this.course, p = this.sim.p, z0 = p.z - BACK, n = Math.ceil((FAR + BACK) / 4) + 2;
    if (!c.storms || !c.storms.length) { this.dust4 = null; return; }
    const a = (this.dust4 ||= new Float32Array(n)); let sum = 0;
    for (let i = 0; i < n; i++) { a[i] = sum; sum += stormAt(c, z0 + i * 4 + 2).k * 4; }
    this.dustZ0 = z0;
  }
  fogAt(z) {
    const a = this.dust4; if (!a) return 0;
    const i = clamp(Math.floor((z - this.dustZ0) / 4), 0, a.length - 1), seen = a[i] - a[clamp(Math.floor(BACK / 4), 0, a.length - 1)];
    return clamp(seen / STORM_SEE, 0, 1);
  }
  /** A sandstorm: the sky gone to dust, sand blowing across the picture with the wind (for the eye only). */
  drawStorm(ctx, bottom) {
    const c = this.course, p = this.sim.p; if (!c.storms || !c.storms.length) return;
    const k = stormAt(c, p.z).k, wind = windAt(c, p.z);
    const top = -(this.s.bands?.top || 0);
    if (k <= 0.01) return;
    ctx.fillStyle = `rgba(${DUST.join(',')},${(0.16 * k).toFixed(3)})`; ctx.fillRect(0, top, W, bottom - top);
    ctx.strokeStyle = `rgba(245,222,179,${(0.45 * k).toFixed(3)})`; ctx.lineWidth = 1.5;
    const dir = Math.sign(wind) || 1, n = Math.round(40 * k);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const ph = (this.t * (1.2 + hash(i * 7) * 1.4) + hash(i * 13)) % 1, y = top + hash(i * 29 + 5) * (bottom - top), x = dir > 0 ? -40 + ph * (W + 80) : W + 40 - ph * (W + 80);
      ctx.moveTo(x, y); ctx.lineTo(x - dir * (18 + 30 * hash(i)), y + 3);
    }
    ctx.stroke();
  }
  /** A treasure chest, half dug out of the sand by the wind, its lid open on the gold. */
  drawChest(ctx, q) {
    const [x, y, sc] = q, w = 1.3 * sc, h = 0.75 * sc;
    if (w < 1.5 || x < -w || x > W + w) return;
    const glow = 0.5 + 0.5 * Math.sin(this.t * 5 + x);
    ctx.fillStyle = `rgba(253,224,71,${(0.25 + 0.2 * glow).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(x, y - h * 0.5, w * 1.1, h * 1.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#7c4a1e'; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, w * 0.04);
    ctx.beginPath(); ctx.moveTo(x - w / 2, y - h * 1.35); ctx.lineTo(x + w / 2, y - h * 1.35); ctx.lineTo(x + w * 0.42, y - h * 1.95); ctx.lineTo(x - w * 0.42, y - h * 1.95); ctx.closePath(); ctx.fill(); ctx.stroke();   // the lid, open
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.ellipse(x, y - h * 0.95, w * 0.46, h * 0.3, 0, 0, TAU); ctx.fill();                                                                // the gold
    ctx.fillStyle = '#92400e'; ctx.fillRect(x - w / 2, y - h * 0.95, w, h * 0.95); ctx.strokeRect(x - w / 2, y - h * 0.95, w, h * 0.95);                                     // the box
    ctx.fillStyle = '#fbbf24'; ctx.fillRect(x - w / 2, y - h * 0.62, w, h * 0.12); ctx.fillRect(x - w * 0.06, y - h * 0.8, w * 0.12, h * 0.3);                                // its bands and lock
    ctx.fillStyle = '#f0c98a'; ctx.beginPath(); ctx.ellipse(x, y, w * 0.75, h * 0.28, 0, 0, TAU); ctx.fill();                                                                  // the sand round its foot
    ctx.save(); ctx.fillStyle = '#ffffff'; ctx.globalAlpha *= glow; const sp = Math.max(1, w * 0.05);                                                                          // glints
    ctx.fillRect(x - w * 0.2, y - h * 1.15, sp, sp); ctx.fillRect(x + w * 0.15, y - h * 1.05, sp, sp); ctx.restore();
  }
  /** Heat shimmer over the far sand (for the eye only). */
  drawHaze(ctx) {
    ctx.strokeStyle = 'rgba(255,250,235,0.18)'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const y = HORIZON + 4 + i * 5;
      ctx.beginPath(); for (let x = 0; x <= W; x += 12) ctx.lineTo(x, y + Math.sin(x * 0.05 + this.t * 3 + i) * 1.5); ctx.stroke();
    }
  }

  drawHud(ctx) {
    const sim = this.sim, p = sim.p, c = this.course;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (this.bonus) {
      ctx.fillStyle = 'rgba(40,16,40,0.55)'; roundRect(ctx, W / 2 - 110, 12, 220, 30, 15); ctx.fill();
      ctx.fillStyle = '#fbcfe8'; ctx.font = '800 15px system-ui, sans-serif'; ctx.fillText('★ MIRAGE RUSH ★', W / 2, 28);
      return;
    }
    // the clock
    const left = Math.max(0, sim.clock), low = left < 5, flash = low && Math.floor(this.t * 4) % 2;
    ctx.fillStyle = low ? 'rgba(127,29,29,0.75)' : 'rgba(40,24,12,0.6)'; roundRect(ctx, W / 2 - 64, 10, 128, 44, 14); ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : low ? '#fecaca' : '#fef3c7'; ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText(left.toFixed(1), W / 2, 33);
    // the heat: a thermometer at the top left, with the HOT mark
    const h = p.heat || 0, hx = 16, hy = 18, hw = 104;
    ctx.fillStyle = 'rgba(40,24,12,0.6)'; roundRect(ctx, hx - 4, hy - 8, hw + 34, 30, 12); ctx.fill();
    const grad = ctx.createLinearGradient(hx + 24, 0, hx + 24 + hw, 0); grad.addColorStop(0, '#38bdf8'); grad.addColorStop(0.6, '#fbbf24'); grad.addColorStop(1, '#ef4444');
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(ctx, hx + 24, hy, hw, 12, 6); ctx.fill();
    ctx.fillStyle = grad; roundRect(ctx, hx + 24, hy, Math.max(6, hw * h), 12, 6); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(hx + 24 + hw * HOT - 1, hy - 3, 2, 18);
    ctx.font = '16px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillText(h > HOT && Math.floor(this.t * 4) % 2 ? '🔥' : '☀️', hx - 1, hy + 6);
    ctx.textAlign = 'center';
    // how far to the finish, with the gates marked
    const x0 = 16, w = W - 32, at = (z) => x0 + w * clamp(z / c.len, 0, 1);
    ctx.fillStyle = 'rgba(40,24,12,0.5)'; roundRect(ctx, x0, 62, w, 10, 5); ctx.fill();
    ctx.fillStyle = '#fde68a'; roundRect(ctx, x0, 62, Math.max(8, at(p.z) - x0), 10, 5); ctx.fill();
    for (const q of c.storms || []) { ctx.fillStyle = 'rgba(146,64,14,0.55)'; ctx.fillRect(at(q.z0), 62, at(q.z1) - at(q.z0), 10); }      // the sandstorms
    for (const k of c.chests || []) if (!k.got) { ctx.fillStyle = '#facc15'; ctx.fillRect(at(k.z) - 2, 64, 4, 6); }                      // the treasure still out there
    c.gates.forEach((g, k) => { ctx.fillStyle = sim.gate >= k ? '#86efac' : '#ffffff'; ctx.fillRect(at(g.z) - 1.5, 58, 3, 18); });
    ctx.fillStyle = '#ffffff'; ctx.fillRect(at(c.len) - 2, 56, 4, 22);
    ctx.fillStyle = '#fef3c7'; ctx.textAlign = 'left'; ctx.font = '700 12px system-ui, sans-serif';
    const next = c.gates.find((g, k) => k > sim.gate);
    ctx.fillText(next ? `Checkpoint ${Math.max(0, Math.round(next.z - p.z))} m` : `Finish ${Math.max(0, Math.round(c.len - p.z))} m`, x0 + 2, 88);
    ctx.textAlign = 'right';
    const wind = c.storms?.length ? windAt(c, p.z) : 0;
    ctx.fillText(`${Math.abs(wind) > 0.3 ? (wind > 0 ? 'WIND ▶ · ' : '◀ WIND · ') : ''}${Math.round(p.v * 3.6)} km/h${p.tuck && !p.air ? ' · TUCK' : ''}${p.soft ? ' · SOFT SAND' : ''}`, x0 + w - 2, 88);
    if (sim.rivals.length) {                               // your place in the race, and the rivals on the bar
      for (const r of sim.rivals) { ctx.fillStyle = RIVALS[r.id].flag; ctx.beginPath(); ctx.arc(at(r.z), 67, 4, 0, TAU); ctx.fill(); ctx.strokeStyle = '#05050a'; ctx.lineWidth = 1.5; ctx.stroke(); }
      const place = sim.place(), n = sim.rivals.length + 1;
      ctx.fillStyle = 'rgba(40,24,12,0.6)'; roundRect(ctx, x0 + w - 84, 100, 84, 28, 12); ctx.fill();
      ctx.fillStyle = place === 1 ? '#fde047' : '#fef3c7'; ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(`${ORD[place]} / ${n}`, x0 + w - 42, 115);
      if (p.draft > 0) {                                   // the slipstream charging
        ctx.fillStyle = 'rgba(255,255,255,0.2)'; roundRect(ctx, x0 + w - 84, 132, 84, 6, 3); ctx.fill();
        ctx.fillStyle = '#5eead4'; roundRect(ctx, x0 + w - 84, 132, Math.max(6, 84 * Math.min(1, p.draft / DRAFT_T)), 6, 3); ctx.fill();
      }
    }
  }

  drawButtons(ctx) {
    const C = this.ctl, on = this.btnOn;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [k, label] of [['left', '◀'], ['right', '▶'], ['tuck', 'TUCK'], ['jump', 'JUMP']]) {
      const b = C[k];
      ctx.fillStyle = on[k] ? 'rgba(234,88,12,0.85)' : 'rgba(80,40,16,0.6)'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.font = k === 'tuck' || k === 'jump' ? `800 ${k === 'jump' ? 17 : 14}px system-ui, sans-serif` : '800 30px system-ui, sans-serif'; ctx.fillText(label, b.x, b.y + 1);
    }
  }
}
