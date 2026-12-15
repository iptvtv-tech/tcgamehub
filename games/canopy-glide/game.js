// ─────────────────────────────────────────────────────────────
//  CANOPY GLIDE — Zone 7 (Emerald Wilds), slot 39.
//
//  One button. On a tree, press to leap off the launch branch (a crouch and a
//  wiggle first). In the air, HOLD to tuck in and dive (fast and steep, gaining
//  speed), LET GO to spread out and glide (a slow sink; spare speed swoops you
//  back up). Warm updrafts lift a glide. Land on the next tree's branch (or grab
//  its trunk near it), scamper up to its launch branch, and go again, tree to
//  tree to the nest. Dead snags and hanging boughs knock you down; falling into
//  the crowns below costs a life (back on the last tree you reached).
//
//  High in the treetops at sunset (sky.js): the sun sinks a little lower each
//  level. Gameplay randomness comes only from s.rng (Daily Challenge). Rules and
//  level generation live in world.js, shared with check.mjs and bench.mjs.
// ─────────────────────────────────────────────────────────────
import { Sky } from './sky.js';
import { runGame, progressBar, clamp, roundRect } from '../../assets/js/engine.js';
import { drawIcemanCameo } from '../../assets/js/iceman-cameo.js';
import { W, H, CEIL, FLOOR, BODY, TW, DRAFT_FROM, SNAG_FROM, HAWK_FROM, WIND_FROM, RING_FROM, SWAY_FROM, RING_R, swayAt, perfectAt, branchOf, ROUTE_FROM, MAX_CARRY, HAWK_SPAN, HAWK_WARN, OWL_REACH, isOwlLevel, owlStart, stepOwl, stepFly, launch, meets, draftAt, windAt, hawkAt, makeLevel } from './world.js';

const CLIMB_T = 0.75;        // s to scamper from the landing branch up to the launch branch
const LEAP_T = 0.14;         // s of crouch and wiggle between the press and the leap
// Original music: hunted through the treetops at dusk. War drums, stabbing low strings, a dry harp and a
// wooden flute calling over them, in D minor with a Phrygian edge (assets/js/audio.js 'hunt' kit).
const _ = null;
const TUNE = [
  62, _, 65, _, 69, _, 67, 65,   63, _, 67, _, 70, _, 69, 67,
  65, _, 62, _, 69, _, _, _,     64, _, 67, _, 72, _, 70, 69,
  70, _, 69, _, 65, _, 62, _,    63, _, 65, _, 67, _, 70, _,
  69, _, 67, _, 64, _, 61, _,    62, _, _, _, _, _, _, _,
];
const MUSIC = { bpm: 138, style: 'hunt', kit: 'hunt', melody: TUNE };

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
  levelInfo: (level) => isOwlLevel(level) ? 'The Great Owl is hunting! It flies on and on behind you: keep moving and reach the nest before it catches you.'
    : level === 1 ? 'Tap to leap. In the air, HOLD to dive and LET GO to glide. Grab acorns: they ride in your cheeks (and weigh you down) until you stash them in a hollow tree or the nest.'
    : level === SNAG_FROM ? 'Dead snags and hanging boughs! Dive under them or glide over them.'
    : level === ROUTE_FROM ? 'Two roads! Glide high to the top branch, or dive low past the snags to the lower branch for golden acorns and a bonus.'
    : level === DRAFT_FROM ? 'Warm updrafts! Glide through the shimmering air to rise.'
    : level === RING_FROM ? 'Fireflies! Glide through their glowing rings for points that build your multiplier. Land mid-branch for a Perfect!'
    : level === SWAY_FROM ? 'The hanging boughs swing in the evening breeze now. Time your glide past them.'
    : level === HAWK_FROM ? 'Hawks! One circles, screeches and shows its line, then swoops. Be somewhere else when it does.'
    : level === WIND_FROM ? 'Wind in the treetops! A headwind slows you, a tailwind carries you. Watch the arrow and the leaves.'
    : 'Tree to tree, all the way to the nest.',
  titleHint: 'Hold to dive, let go to glide. Swoop from tree to tree to the nest.',
  create: (shell) => new CanopyGlide(shell),
});

/** Canopy Glide's own sounds (S = the shell's sound; pan -1 left … 1 right). */
const SFX = {
  scrabble: (S) => { for (let i = 0; i < 4; i++) S.noise({ dur: 0.03, vol: 0.06, freq: 2600, type: 'bandpass', delay: i * 0.03 }); },
  leap: (S) => { S.noise({ dur: 0.3, vol: 0.09, freq: 900, to: 2800, type: 'bandpass' }); S.tone({ freq: 1800, to: 2600, dur: 0.06, type: 'sine', vol: 0.04 }); },
  wind: (S, k = 0) => { if (k > 0.03) S.noise({ dur: 0.34, vol: 0.015 + 0.07 * k, freq: 500 + 1400 * k, to: 700 + 1600 * k, type: 'bandpass' }); },
  dive: (S) => S.noise({ dur: 0.5, vol: 0.06, freq: 1200, to: 3800, type: 'bandpass' }),
  swoop: (S) => { S.noise({ dur: 0.6, vol: 0.07, freq: 3200, to: 700, type: 'bandpass' }); S.tone({ freq: 900, to: 1500, dur: 0.3, type: 'sine', vol: 0.03 }); },
  land: (S) => {                                                    // claws on bark, a leafy rustle
    for (let i = 0; i < 3; i++) S.noise({ dur: 0.04, vol: 0.08, freq: 3500, type: 'highpass', delay: i * 0.025 });
    S.tone({ freq: 210, to: 150, dur: 0.07, type: 'sine', vol: 0.14, attack: 0.002 });
    S.noise({ dur: 0.3, vol: 0.06, freq: 2400, to: 1200, type: 'bandpass', delay: 0.05 });
  },
  chirp: (S) => { for (let i = 0; i < 3; i++) S.tone({ freq: 3400 - i * 200, to: 4200 - i * 200, dur: 0.035, type: 'sine', vol: 0.035, delay: 0.1 + i * 0.06 }); },
  squeak: (S) => S.tone({ freq: 2600, to: 3600, dur: 0.12, type: 'sine', vol: 0.06 }),
  acorn: (S, k = 0) => {
    S.noise({ dur: 0.05, vol: 0.08, freq: 1800, type: 'bandpass' });
    const b = 76 + [0, 2, 4, 7, 9, 12][Math.min(5, k)];
    S.tone({ freq: S.note(b), dur: 0.35, type: 'sine', vol: 0.12, attack: 0.001, delay: 0.02 });
    S.tone({ freq: S.note(b + 12), dur: 0.2, type: 'sine', vol: 0.04, attack: 0.001, delay: 0.02 });
  },
  draft: (S) => { S.noise({ dur: 1.0, vol: 0.05, freq: 300, to: 1200, type: 'bandpass' }); S.tone({ freq: S.note(74), to: S.note(81), dur: 0.8, type: 'sine', vol: 0.025, attack: 0.2 }); },
  // a red-tail's scream: a hoarse "keee-aarr", rough and falling, with a growl under it
  screech: (S, pan = 0, v = 1) => {
    const N = 22, seg = 0.032;
    for (let i = 0; i < N; i++) {
      const k = i / (N - 1), env = Math.min(1, i / 3) * (1 - k * k * 0.85), f = 3100 - 1500 * k * k, wob = i % 2 ? 1.09 : 0.93;
      S.tone({ freq: f * wob, to: f * (2 - wob) * 0.99, dur: seg * 1.5, type: 'sawtooth', vol: 0.045 * env * v, delay: i * seg, attack: 0.004, pan });
      S.tone({ freq: f * 0.5 * wob, dur: seg * 1.5, type: 'square', vol: 0.012 * env * v, delay: i * seg, attack: 0.004, pan });
    }
    S.noise({ dur: N * seg, vol: 0.05 * v, freq: 2800, to: 1500, type: 'bandpass', pan });
  },
  // its dive: the air whistling louder and higher as it comes
  whistle: (S) => { S.tone({ freq: 700, to: 2300, dur: 0.55, type: 'sine', vol: 0.05, attack: 0.3 }); S.noise({ dur: 0.6, vol: 0.06, freq: 900, to: 3200, type: 'bandpass', }); },
  // wings going past, left to right or right to left, dropping in pitch as they go (Doppler)
  rush: (S, dir = 1, v = 1) => {
    for (let i = 0; i < 8; i++) { const k = i / 7; S.noise({ dur: 0.09, vol: 0.1 * v * Math.sin(Math.PI * (0.15 + k * 0.85)), freq: 2600 - 1900 * k, type: 'bandpass', delay: i * 0.05, pan: dir * (k * 1.6 - 0.8) }); }
    S.tone({ freq: 220, to: 90, dur: 0.4, type: 'triangle', vol: 0.05 * v, delay: 0.12 });
    for (let i = 0; i < 3; i++) S.noise({ dur: 0.05, vol: 0.06 * v, freq: 700, type: 'lowpass', delay: 0.08 + i * 0.11, pan: dir * (i * 0.6 - 0.6) });   // wingbeats
  },
  perfect: (S, k = 1) => { const b = 79 + Math.min(k, 5) * 2; [0, 4, 7, 12].forEach((d, i) => S.tone({ freq: S.note(b + d), dur: 0.18, type: 'triangle', vol: 0.07, delay: i * 0.045, attack: 0.002 })); },
  ring: (S, k = 1) => { const b = 84 + (k % 6) * 2; S.tone({ freq: S.note(b), dur: 0.5, type: 'sine', vol: 0.08, attack: 0.002 }); S.tone({ freq: S.note(b + 7), dur: 0.4, type: 'sine', vol: 0.05, delay: 0.06, attack: 0.002 }); S.noise({ dur: 0.25, vol: 0.03, freq: 7000, type: 'highpass' }); },
  // the Great Owl: a deep, slow hoot (lower and louder as it closes in), soft heavy wingbeats, its strike
  greatHoot: (S, k = 0) => { const b = 150 - k * 25; [0, 0.42, 0.62, 0.82].forEach((d, i) => S.tone({ freq: b + (i === 0 ? 12 : 0), to: b - 14, dur: i ? 0.17 : 0.34, type: 'sine', vol: 0.08 + 0.08 * k, delay: d, attack: 0.05 })); },
  owlBeat: (S, k = 0) => S.noise({ dur: 0.2, vol: 0.05 + 0.08 * k, freq: 260, to: 120, type: 'lowpass' }),
  owlStrike: (S) => { S.noise({ dur: 0.35, vol: 0.2, freq: 700, to: 160, type: 'lowpass' }); S.tone({ freq: 640, to: 220, dur: 0.5, type: 'sawtooth', vol: 0.07, attack: 0.01 }); S.tone({ freq: 2400, to: 3000, dur: 0.15, type: 'sine', vol: 0.06, delay: 0.05 }); },
  gust: (S, k = 0.5) => { S.noise({ dur: 1.4, vol: 0.03 + 0.04 * k, freq: 350, to: 900, type: 'bandpass', attack: 0.4 }); S.noise({ dur: 1.0, vol: 0.015, freq: 2400, to: 1600, type: 'bandpass', delay: 0.3 }); },
  bonk: (S) => { S.noise({ dur: 0.12, vol: 0.14, freq: 900, type: 'lowpass' }); S.tone({ freq: 380, to: 200, dur: 0.1, type: 'triangle', vol: 0.12 }); },
  crash: (S) => { S.noise({ dur: 0.6, vol: 0.2, freq: 2600, to: 500, type: 'bandpass' }); S.noise({ dur: 0.3, vol: 0.12, freq: 500, type: 'lowpass', delay: 0.05 }); },
  win: (S) => {                                                     // chirps and a harp running up the scale
    SFX.chirp(S);
    [0, 2, 4, 7, 9, 12, 14, 16, 19, 24].forEach((d, i) => { S.tone({ freq: S.note(62 + d), dur: 0.5, type: 'sine', vol: 0.11, delay: 0.25 + i * 0.05, attack: 0.002 }); S.tone({ freq: S.note(74 + d), dur: 0.15, type: 'sine', vol: 0.03, delay: 0.25 + i * 0.05 }); });
  },
  // the evening around you
  thrush: (S, pan = 0) => { const b = 2000 + Math.random() * 800; [0, 0.12, 0.2, 0.36].forEach((d, i) => S.tone({ freq: b + (i % 2) * 500, to: b + 300 + (i % 2) * 400, dur: 0.09, type: 'sine', vol: 0.025, delay: d, pan })); },
  cicada: (S, pan = 0) => { for (let i = 0; i < 14; i++) S.noise({ dur: 0.05, vol: 0.009, freq: 6000, type: 'bandpass', delay: i * 0.06, pan }); },
  evening: (S, pan = 0) => { S.tone({ freq: 1500, to: 1100, dur: 0.4, type: 'sine', vol: 0.025, pan, attack: 0.05 }); },
  owl: (S, pan = 0) => { [0, 0.35, 0.55].forEach((d) => S.tone({ freq: 380, to: 340, dur: 0.22, type: 'sine', vol: 0.03, delay: d, pan, attack: 0.04 })); },
};

class CanopyGlide {
  constructor(s) {
    this.s = s; this.t = 0;
    this.sky = new Sky();
    this.pose = { spread: 0, crouch: 0, brake: 0, tilt: 0, tail: 0, look: 0, nib: 0, ear: 0, grab: 0 };
    this.idleT = 0; this.earT = 2; this.ambT = 1; this.windT = 0; this.lines = [];
    this.startLevel(1);
  }
  sfx(name, ...a) { try { SFX[name](this.s.sound, ...a); } catch { /* no audio */ } }

  startLevel(level) {
    this.level = level;
    const lv = this.lv = makeLevel(level, this.s.rng);
    this.trees = lv.trees; this.obs = lv.obs; this.drafts = lv.drafts; this.fruit = lv.fruit;
    this.nestX = this.trees[this.trees.length - 1].tx;
    this.deaths = 0; this.best = 0; this.cam = 0;
    this.owl = isOwlLevel(level) ? owlStart(lv, 0) : null; this.caught = false; this.hootT = 1;
    this.rings = lv.rings; this.streak = 0; this.pouch = [];
    this.trail = []; this.leaves = []; this.landed = null;
    this.hintT = level === 1 ? 9 : 0;
    this.perch(0);
    this.sfx('chitter');
  }

  /** On tree i, at its launch branch, waiting for a press. */
  perch(i) {
    this.from = i; this.fly = null; this.knock = null; this.climb = null;
    this.waiting = true; this.latch = true; this.dived = false; this.rise = 0; this.preT = 0; this.idleT = 0;
    for (const h of this.lv.hawks) if (h.gap === i) h.cried = h.rushed = h.dove = false;
  }

  held() { const i = this.s.input; return i.isDown('action') || i.pointer.down; }

  onAction(a) {
    if (a !== 'action' && a !== 'press') return;
    this.hintT = Math.min(this.hintT, 4);
    if (this.waiting && !this.climb && !this.landed && !this.preT) { this.preT = LEAP_T; this.sfx('scrabble'); }   // a crouch and a wiggle, then the leap
  }

  leap() {
    this.waiting = false; this.latch = true; this.preT = 0;
    this.fly = launch(this.lv, this.from, this.pouch.length); this.prevY = this.fly.y;
    if (this.owl && !this.owl.go) { this.owl.go = true; this.sfx('greatHoot', 0.6); }
    this.trail = [];
    this.sfx('leap');
  }

  onLifeLost() {
    this.deaths++; this.streak = 0;
    if (this.pouch.length) {                                       // a fall spills the cheeks
      const tr = this.trees[this.from];
      this.s.fx.text(tr.tx - this.cam + 40, 200, `Dropped ${this.pouch.length} acorn${this.pouch.length > 1 ? 's' : ''}!`, { color: '#fca5a5', size: 18, life: 1.2 });
      this.pouch = [];
    }
    this.s.resetCombo();
    this.perch(this.from);
    if (this.owl) this.owl = owlStart(this.lv, this.from);
  }

  /** Landed on tree i's branch: scamper up to its launch branch (or into the nest). */
  land(i) {
    const s = this.s, f = this.fly, tr = this.trees[i], b = branchOf(tr, f), low = b === tr.low;
    const x = Math.min(f.x, tr.tx - BODY + 2), y = f.x + BODY >= tr.tx ? Math.min(f.y, b.y + 24) : b.y - BODY;   // on the trunk: it climbs from there
    this.fly = null; this.from = i; this.grabT = 0.35;
    this.sfx('land'); this.sfx('chirp');
    for (let k = 0; k < 6; k++) this.leaves.push({ x, y: y + BODY, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 80, t: 0, r: Math.random() * 6 });
    if (i > this.best) {
      this.best = i;
      s.unlock('first');
      if (!tr.nest) s.award(20 * this.level, x - this.cam, y - 30, { chain: true, color: '#86efac' });
      // the low road: a bonus, and three in a row is a badge
      if (low) {
        this.lowRun = (this.lowRun || 0) + 1;
        s.award(40 * this.level, x - this.cam, y - 100, { chain: true, color: '#fbbf24', size: 20 });
        s.fx.text(x - this.cam, y - 126, 'LOW ROAD!', { color: '#fcd34d', size: 22, life: 1 });
        if (this.lowRun >= 3) s.unlock('lowroad');
      } else if (tr.low) this.lowRun = 0;
      // a perfect landing: on the branch itself, in its middle
      if (f.x + BODY < tr.tx && perfectAt(tr, f.x, b)) {
        this.streak++;
        const k = Math.min(this.streak, 5);
        s.award(30 * this.level * k, x - this.cam, y - 56, { chain: false, color: '#fde047', size: 20 });
        s.fx.text(x - this.cam, y - 84, k > 1 ? `Perfect! ×${k}` : 'Perfect!', { color: '#fef08a', size: 20, life: 1 });
        s.fx.burst(x - this.cam, y + BODY, { color: '#fde047', count: 14, speed: 110, life: 0.5 });
        this.sfx('perfect', k);
        if (this.streak >= 5) s.unlock('perfect5');
      } else this.streak = 0;
    }
    if (tr.hollow || tr.nest) this.stash(x, y);
    if (tr.nest) return this.reachNest(x, y);
    this.climb = { x0: x, y0: y, x1: tr.tx + TW + 22, y1: tr.launch.y - BODY, t: 0 };
    this.waiting = true;
  }

  reachNest(x, y) {
    const s = this.s;
    this.landed = { x, y };
    s.unlock('nest');
    if (this.fruit.some((q) => !q.gold) && this.fruit.every((q) => q.got || q.gold)) s.unlock('acorns');
    if (this.level >= 3 && this.deaths === 0) s.unlock('flawless');
    if (this.owl && !this.caught) { s.unlock('owl'); s.award(100 * this.level, x - this.cam, y - 92, { chain: false, color: '#fdba74' }); s.fx.text(x - this.cam, y - 120, 'Outflew the owl!', { color: '#fdba74', size: 20, life: 1.4 }); }
    s.award(150 * this.level, x - this.cam, y - 40, { chain: true, color: '#fde047', size: 22 });
    if (this.deaths === 0) s.award(50 * this.level, x - this.cam, y - 66, { chain: false, color: '#fef08a' });
    s.fx.burst(x - this.cam, y, { color: '#fde047', count: 36, speed: 240 });
    this.sfx('win');
    s.completeLevel();
  }

  /** Empty the cheeks into a hollow or the nest: every acorn scores now (golden ones more), a full load more still. */
  stash(x, y) {
    const s = this.s, n = this.pouch.length;
    if (!n) return;
    const pts = this.pouch.reduce((a, gold) => a + (gold ? 100 : 40), 0) * this.level;
    s.award(pts, x - this.cam, y - 140, { chain: true, color: '#fbbf24', size: 22 });
    s.fx.text(x - this.cam, y - 168, n >= MAX_CARRY ? 'FULL CHEEKS STASHED!' : `Stashed ${n}!`, { color: '#fde68a', size: n >= MAX_CARRY ? 22 : 18, life: 1.2 });
    if (n >= MAX_CARRY) { s.award(150 * this.level, x - this.cam, y - 196, { chain: false, color: '#fef08a', size: 20 }); s.unlock('stash'); }
    s.fx.burst(x - this.cam, y, { color: '#d97706', count: 10 + n * 4, speed: 120, life: 0.5 });
    this.sfx('perfect', Math.min(5, n));
    this.pouch = [];
  }

  pickFruit(f) {
    const s = this.s;
    for (const q of this.fruit) {
      if (q.got || Math.hypot(q.x - f.x, q.y - f.y) > BODY + 16) continue;
      q.got = true;
      if (this.pouch.length < MAX_CARRY) {                          // into the cheeks: heavier, and scores once stashed
        this.pouch.push(!!q.gold); f.load = this.pouch.length;
        s.fx.text(q.x - this.cam, q.y - 18, this.pouch.length >= MAX_CARRY ? 'Cheeks full!' : `+1 ${q.gold ? 'golden ' : ''}acorn`, { color: q.gold ? '#facc15' : '#fde68a', size: 14, life: 0.7 });
      } else s.award((q.gold ? 60 : 25) * this.level, q.x - this.cam, q.y - 14, { chain: false, color: q.gold ? '#facc15' : '#fde68a', size: q.gold ? 22 : 20 });   // (cheeks full: eaten on the spot)
      this.sfx('acorn', this.nuts = (this.nuts || 0) + 1);
      s.fx.burst(q.x - this.cam, q.y, { color: '#d97706', count: 8, speed: 90, life: 0.3 });
    }
  }

  /** Through a firefly ring: points that build the multiplier, and the fireflies scatter. */
  passRings(f) {
    const s = this.s;
    for (const r of this.rings) {
      if (r.got || r.gap !== this.from || Math.hypot(r.x - f.x, r.y - f.y) > RING_R) continue;
      r.got = true; this.ringRun = (this.ringRun || 0) + 1;
      s.award(40 * this.level, r.x - this.cam, r.y - 30, { chain: true, color: '#bef264' });
      s.fx.burst(r.x - this.cam, r.y, { color: '#d9f99d', count: 24, speed: 150, life: 0.7 });
      this.sfx('ring', this.ringRun);
      if (this.rings.length >= 3 && this.rings.every((q) => q.got)) s.unlock('rings');
    }
  }

  bonk(f, word = 'Bonk!') {
    const s = this.s;
    this.knock = { t: 0 };
    f.vx = -70; f.vy = -90;
    this.sfx('bonk'); this.sfx('squeak'); s.fx.shake(4, 0.2);
    s.fx.burst(f.x - this.cam, f.y, { color: '#a3e635', count: 14, speed: 140, life: 0.5 });
    s.fx.text(f.x - this.cam, f.y - 40, word, { color: '#fde68a', size: 22, life: 1 });
  }

  update(dt) {
    const s = this.s;
    this.t += dt;
    if (this.hintT > 0) this.hintT -= dt;
    if (this.grabT > 0) this.grabT -= dt;
    this.sounds(dt);
    if (this.preT > 0 && (this.preT -= dt) <= 0) this.leap();
    if (this.waiting && !this.climb) this.idleT += dt;
    for (const l of this.leaves) { l.t += dt; l.vy += 300 * dt; l.vx *= 1 - dt; l.x += l.vx * dt; l.y += l.vy * dt; }
    this.leaves = this.leaves.filter((l) => l.t < 1.6);
    if (this.owl && !this.landed && !this.knock) {
      const p = this.pos();
      if (stepOwl(this.lv, this.owl, p.x, p.y, dt)) return this.caughtByOwl(p);
      this.owlSounds(dt, p.x - this.owl.x);
    }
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
    this.hawkCries(f);
    if (inDraft && !hold) {
      this.rise += Math.max(0, py - f.y);
      if (this.rise > 120) s.unlock('updraft');
      if (!this.drafting) { this.drafting = true; this.sfx('draft'); }
    } else { this.drafting = false; this.rise = 0; }
    this.trail.push({ x: f.x, y: f.y }); if (this.trail.length > 22) this.trail.shift();
    this.pickFruit(f);
    this.passRings(f);
    const e = meets(this.lv, f, py, this.from);
    if (e === 'land') return this.land(this.from + 1);
    if (e === 'bonk') return this.bonk(f);
    if (e === 'hawk') { this.sfx('screech', 0, 1.3); return this.bonk(f, 'Hawk!'); }
    if (e === 'floor') return this.fall(f);
  }

  /** A hawk screeches as it starts to show its line, and its wings rush past as it swoops. */
  hawkCries(f) {
    for (const h of this.lv.hawks) {
      if (h.gap !== this.from) continue;
      if (!h.cried && f.t >= h.tp - HAWK_SPAN - HAWK_WARN) { h.cried = true; this.sfx('screech', clamp((h.px - HAWK_SPAN * 460 * h.dx - f.x) / 300, -0.8, 0.8)); }
      if (!h.dove && f.t >= h.tp - HAWK_SPAN) { h.dove = true; this.sfx('whistle'); }
      if (!h.rushed && f.t >= h.tp - 0.2) { h.rushed = true; this.sfx('rush', Math.sign(h.dx)); }
    }
  }

  /** The Great Owl caught up: one life, and it drops back behind the last tree reached. */
  caughtByOwl(p) {
    const s = this.s;
    this.caught = true;
    this.sfx('owlStrike'); s.fx.shake(6, 0.3);
    s.fx.burst(p.x - this.cam, p.y, { color: '#d6d3d1', count: 22, speed: 160 });
    s.fx.text(p.x - this.cam, p.y - 50, 'Caught!', { color: '#fdba74', size: 24, life: 1.1 });
    this.fly = null; this.knock = null; this.climb = null; this.preT = 0;
    return s.hurt();
  }

  /** Hoots that come faster as it closes in, and the thump of its wings when it's near. */
  owlSounds(dt, gap) {
    const near = clamp(1 - (gap - OWL_REACH) / 260, 0, 1);
    if ((this.hootT -= dt) <= 0) { this.hootT = 2.6 - near * 1.8; this.sfx('greatHoot', near); }
    if (near > 0.45 && (this.beatT = (this.beatT ?? 0) - dt) <= 0) { this.beatT = 0.42; this.sfx('owlBeat', near); }
  }

  fall(f) {
    const s = this.s;
    this.sfx('crash');
    s.fx.burst(f.x - this.cam, FLOOR, { color: '#65a30d', count: 22, speed: 170 });
    s.fx.text(f.x - this.cam, FLOOR - 60, 'Crash!', { color: '#fde68a', size: 22, life: 1 });
    this.fly = null; this.knock = null;
    return s.hurt();
  }

  idle(dt) { this.t += dt; }

  /** The evening around you and the wind of your own flight (sounds only: Math.random). */
  sounds(dt) {
    if ((this.ambT -= dt) <= 0) {
      this.ambT = 1.5 + Math.random() * 3;
      const pick = ['thrush', 'thrush', 'cicada', 'cicada', 'evening', 'owl'][Math.floor(Math.random() * 6)];
      this.sfx(pick, Math.random() * 1.6 - 0.8);
    }
    const w = this.level >= WIND_FROM ? windAt(this.lv, this.pos().x) : 0;
    if (Math.abs(w - (this.windNow || 0)) > 5) { if (w) this.sfx('gust', Math.min(1, Math.abs(w) / 60)); this.windNow = w; }
    const f = this.fly;
    if (f && !this.knock && (this.windT -= dt) <= 0) {
      this.windT = 0.22;
      const sp = Math.hypot(f.vx, f.vy);
      this.sfx('wind', Math.min(1, Math.max(0, (sp - 180) / 360)));
    }
  }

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

  /** Ease the squirrel's pose towards what it's doing (looks only). */
  stepPose(rdt) {
    const P = this.pose, f = this.fly, k = 1 - Math.exp(-rdt * 14), want = { spread: 0, crouch: 0, brake: 0, tilt: 0, tail: 0, look: 0, nib: 0, ear: 0, grab: 0 };
    if (f && !this.knock) {
      const hold = !this.latch && this.held();
      want.spread = hold ? 0.12 : 1;
      want.tilt = Math.atan2(f.vy, f.vx) * 0.85;
      want.tail = clamp(-f.vy / 500, -0.6, 0.6) + (want.tilt - P.tilt) * 4 + Math.sin(this.t * 5) * 0.06;   // flicks to steer
      const tr = this.trees[this.from + 1];
      if (tr && !hold) want.brake = clamp(1 - (tr.tx - f.x) / 120, 0, 1);
    } else if (!f) {
      want.crouch = this.preT > 0 ? 1 : 0;
      const ph = this.idleT % 6;
      want.nib = this.waiting && !this.climb && this.preT <= 0 && ph > 3 && ph < 4.6 ? 1 : 0;
      want.look = this.waiting && ph < 3 ? Math.sin(this.idleT * 0.9) * 0.25 : 0;
      want.grab = this.grabT > 0 ? 1 : 0;
      if ((this.earT -= rdt) <= 0) { this.earT = 1 + Math.random() * 3; this.earFlick = 0.18; }
    }
    if (this.earFlick > 0) { this.earFlick -= rdt; want.ear = 1; }
    for (const key in P) P[key] += (want[key] - P[key]) * k;
  }

  render(ctx) {
    const s = this.s, p = this.pos(), band = s.bands?.bottom || 0, f = this.fly;
    const rdt = clamp(this.t - (this.lastDraw ?? this.t), 0, 0.1); this.lastDraw = this.t;
    this.stepPose(rdt);
    // the camera leans ahead when you're fast
    const lead = f && !this.knock ? clamp((f.vx - 210) * 0.4, -10, 100) : 0;
    this.lead = (this.lead || 0) + (lead - (this.lead || 0)) * (1 - Math.exp(-rdt * 3));
    const end = this.nestX + 160;
    const target = clamp(p.x - W * 0.34 + this.lead, -20, Math.max(0, end - W));
    this.cam += (target - this.cam) * (1 - Math.exp(-rdt * 6));
    const cam = this.cam, dusk = clamp((this.level - 1) / 19, 0, 1);

    this.sky.back(ctx, cam, this.t, rdt, dusk, band);
    this.stepFlybys(rdt);
    this.drawFlybys(ctx, 'far');
    ctx.save(); ctx.translate(-cam, 0);
    this.drawDrafts(ctx);
    for (const o of this.obs) if (o.x1 > cam - 90 && o.x0 < cam + W + 90) (o.kind === 'bough' ? this.drawBough : this.drawSnag).call(this, ctx, o, rdt);
    for (const tr of this.trees) if (tr.tx > cam - 200 && tr.tx < cam + W + 200) this.drawTree(ctx, tr);
    for (const q of this.fruit) if (!q.got) this.drawAcorn(ctx, q.x, q.y, q.gold);
    for (const r of this.rings) if (!r.got && r.x > cam - 60 && r.x < cam + W + 60) this.drawRing(ctx, r);
    this.drawTrail(ctx);
    this.drawHawks(ctx);
    if (this.owl) this.drawOwl(ctx, this.owl.x, this.owl.y + Math.sin(this.t * 2.2) * 6, p);
    for (const l of this.leaves) { ctx.fillStyle = `rgba(163,230,53,${1 - l.t / 1.6})`; ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.t * 5 + l.r); ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
    this.drawSquirrel(ctx, p);
    ctx.restore();
    this.sky.floor(ctx, cam, band);
    this.drawFlybys(ctx, 'near');
    this.drawSpeedLines(ctx, p.x - cam, p.y, rdt);
    this.sky.bugs(ctx, cam, this.t, dusk);
    this.drawWind(ctx, rdt, band);

    // HUD: how far to the nest
    const t0 = this.trees[0].tx, frac = clamp((p.x - t0) / (this.nestX - t0 || 1), 0, 1);
    progressBar(ctx, 16, 14, W - 32, 16, frac, '#fbbf24', `Tree ${this.from + 1} of ${this.trees.length}`);
    // the cheeks: an acorn for each one carried (stash them in a hollow or the nest)
    for (let k = 0; k < MAX_CARRY; k++) {
      const ax = W / 2 - (MAX_CARRY - 1) * 9 + k * 18, ay = 44, has = k < this.pouch.length;
      ctx.globalAlpha = has ? 1 : 0.28;
      ctx.fillStyle = has && this.pouch[k] ? '#facc15' : '#b45309'; ctx.beginPath(); ctx.ellipse(ax, ay + 2, 4.5, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.ellipse(ax, ay - 2.5, 5.5, 3, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (this.windNow) this.drawWindArrow(ctx, this.windNow);
    if (this.owl) this.drawOwlHud(ctx, p);
    if (this.hintT > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(1, this.hintT);
      ctx.fillStyle = 'rgba(30,20,40,.55)'; roundRect(ctx, 40, H - 128, W - 80, 54, 27); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '700 17px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(this.fly ? 'HOLD to dive · LET GO to glide' : 'Tap to leap!', W / 2, H - 95);
      ctx.restore();
    }
  }

  /** A soft ribbon behind a glide, fading and thinning towards its tail. */
  drawTrail(ctx) {
    const tr = this.trail;
    for (let i = 1; i < tr.length; i++) {
      const a = i / tr.length;
      ctx.strokeStyle = `rgba(255,240,200,${a * 0.35})`; ctx.lineWidth = 1 + a * 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
    }
  }

  /** Streaks of air rushing past in a fast dive (screen space). */
  drawSpeedLines(ctx, x, y, rdt) {
    const f = this.fly, sp = f && !this.knock ? Math.hypot(f.vx, f.vy) : 0;
    if (sp > 330 && Math.random() < (sp - 330) / 200) this.lines.push({ x: x + 60 + Math.random() * 120, y: y + (Math.random() - 0.5) * 120, len: 30 + Math.random() * 50, t: 0, ang: Math.atan2(f.vy, f.vx) });
    for (const l of this.lines) { l.t += rdt; l.x -= Math.cos(l.ang) * 900 * rdt; l.y -= Math.sin(l.ang) * 900 * rdt; }
    this.lines = this.lines.filter((l) => l.t < 0.35);
    ctx.lineWidth = 1.5;
    for (const l of this.lines) {
      ctx.strokeStyle = `rgba(255,250,235,${0.5 * (1 - l.t / 0.35)})`;
      ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(l.x + Math.cos(l.ang) * l.len, l.y + Math.sin(l.ang) * l.len); ctx.stroke();
    }
  }

  /**
   * The hawks of the gap you're crossing. Until its swoop a hawk circles over the spot where its swoop
   * starts (S); HAWK_WARN s before the swoop it screeches, shows its line (dashed) and slides out of its
   * circle onto S, turning into the dive; then it swoops along that line at HAWK_V, talons out, exactly
   * where world.js says it is, and after its moment flies by and climbs away. Hawks of gaps ahead
   * circle; gaps behind are gone.
   */
  drawHawks(ctx) {
    const ft = this.fly ? this.fly.t : 0;
    for (const h of this.lv.hawks) {
      if (h.gap < this.from) continue;
      const t0 = h.tp - HAWK_SPAN, t1 = h.tp + HAWK_SPAN, S = hawkAt(h, t0), E = hawkAt(h, t1), ang = Math.atan2(h.dy, h.dx);
      const C = { x: S.x, y: Math.max(S.y, CEIL + 30) - 18 };         // where it circles: over the start of its swoop
      if (C.x < this.cam - 400 || C.x > this.cam + W + 400) continue;
      const mine = h.gap === this.from && this.fly, t = mine ? ft : -1;
      // circling: a smooth ellipse, banked into the turn, a lazy flap now and then
      const a = this.t * 1.3 + h.px * 0.01, rx = 46, ry = 14;
      const cx = C.x + Math.cos(a) * rx, cy = C.y + Math.sin(a) * ry, cang = Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx);
      const glideFlap = Math.max(0, Math.sin(this.t * 1.7 + h.px)) > 0.6 ? this.t * 9 : 0;
      if (mine && t >= t1) {                                        // flyby: past you, pulling up and away
        const u = t - t1, q = { x: E.x + h.dx * 460 * u, y: E.y + h.dy * 460 * u - 520 * u * u };
        if (q.x > this.cam - 120 && q.x < this.cam + W + 120 && q.y > -120) this.drawHawk(ctx, q.x, q.y, Math.atan2(h.dy * 460 - 1040 * u, h.dx * 460), { flap: t * 13, tuck: Math.max(0, 0.7 - u * 2), bank: 0, talons: Math.max(0, 1 - u * 3) });
      } else if (mine && t >= t0) {                                 // the swoop
        const q = hawkAt(h, t);
        if (q.x > this.cam - 100 && q.x < this.cam + W + 100 && q.y > -100 && q.y < H + 100) {
          for (let j = 3; j >= 1; j--) {                            // motion ghosts
            ctx.globalAlpha = 0.12 * (4 - j);
            this.drawHawk(ctx, q.x - h.dx * 16 * j, q.y - h.dy * 16 * j, ang, { tuck: 1, talons: 1, ghost: true });
          }
          ctx.globalAlpha = 1;
          this.drawHawk(ctx, q.x, q.y, ang, { tuck: 1, talons: clamp((t - t0) / 0.3, 0, 1) });
        } else if (t < h.tp) this.drawEdgeMark(ctx, q.x, q.y);
      } else if (mine && t >= t0 - HAWK_WARN) {                    // warning: out of the circle onto S, turning into the dive
        const u = clamp((t - (t0 - HAWK_WARN)) / HAWK_WARN, 0, 1), e = u * u * (3 - 2 * u), blink = 0.65 + 0.3 * Math.sin(t * 28);
        ctx.save(); ctx.strokeStyle = `rgba(239,68,68,${blink})`; ctx.lineWidth = 4; ctx.setLineDash([12, 10]); ctx.lineDashOffset = -t * 80;
        ctx.beginPath(); ctx.moveTo(S.x, S.y); ctx.lineTo(E.x, E.y); ctx.stroke(); ctx.restore();
        let d = ang - cang; d = Math.atan2(Math.sin(d), Math.cos(d));
        const x = cx + (S.x - cx) * e, y = cy + (S.y - cy) * e;
        this.drawHawk(ctx, x, y, cang + d * e, { flap: t * (14 - 8 * e), tuck: e * 0.6, bank: (1 - e) * 0.5, talons: e * 0.3 });
        this.drawEdgeMark(ctx, x, y);
      } else {
        this.drawHawk(ctx, cx, cy, cang, { flap: glideFlap, tuck: 0, bank: 0.5 });
      }
    }
  }

  /**
   * A red-tailed hawk side-on, flying towards ang (never upside down: facing left it is mirrored).
   * o.flap = wingbeat phase (0 = gliding), o.tuck 0 = wings out .. 1 = folded back in a dive, o.bank
   * = a little lean in a turn, o.talons = feet thrust forward to grab, o.ghost = a flat silhouette for
   * motion ghosts, o.far = a hazy one far off, o.size = scale.
   */
  drawHawk(ctx, x, y, ang, o = {}) {
    const { flap = 0, tuck = 0, bank = 0, talons = 0, ghost = false, far = false, size = 1.5, peek = 0 } = o;
    const left = Math.cos(ang) < 0;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); if (left) ctx.scale(1, -1); ctx.scale(size, size);
    const beat = flap ? Math.sin(flap) : 0.75;                       // +1 wings up .. -1 wings down
    const C = ghost ? { back: '#281810', wing: '#281810', wing2: '#281810', belly: '#281810', head: '#281810', tail: '#281810' }
      : far ? { back: '#3b2f3a', wing: '#463844', wing2: '#33282f', belly: '#5a4a52', head: '#3b2f3a', tail: '#523a3a' }
      : { back: '#4a2c18', wing: '#6b4024', wing2: '#3a2212', belly: '#efe2c8', head: '#3d2414', tail: '#c2410c' };
    // one long pointed wing from the shoulder: up when beat = 1, swept down and back when -1, folded back in a dive
    const wing = (dx, dy, k, col) => {
      const th = (-0.35 + (beat - 1) * 1.05) * (1 - tuck) + (-1.45) * tuck - bank * 0.3, L = 37 * k * (1 - tuck * 0.3);
      ctx.save(); ctx.translate(dx, dy); ctx.rotate(th);
      ctx.beginPath(); ctx.moveTo(4, 0);
      ctx.quadraticCurveTo(7, -L * 0.3, 4, -L * 0.5);                // leading edge out to the wrist
      ctx.quadraticCurveTo(1, -L * 0.8, -5, -L);                     // and on to the pointed tip
      if (!ghost && !far) for (let j = 0; j < 4; j++) { ctx.lineTo(-7 - j * 2.2, -L + 3 + j * 4.2); ctx.lineTo(-6 - j * 2.2, -L + 5.5 + j * 4.2); }   // slotted primaries
      else ctx.lineTo(-13, -L + 16);
      ctx.quadraticCurveTo(-15, -L * 0.35, -10, 0);                  // trailing edge back to the body
      ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      if (!ghost && !far) {
        ctx.strokeStyle = 'rgba(25,12,5,.55)'; ctx.lineWidth = 0.9;   // feather rows
        for (let j = 1; j <= 3; j++) { ctx.beginPath(); ctx.moveTo(3 - j * 0.5, -L * (0.18 + j * 0.16)); ctx.lineTo(-11 + j * 0.8, -L * (0.12 + j * 0.15)); ctx.stroke(); }
        ctx.fillStyle = 'rgba(255,240,215,.18)'; ctx.beginPath(); ctx.moveTo(4, 0); ctx.quadraticCurveTo(6.5, -L * 0.3, 4, -L * 0.5); ctx.lineTo(1, -L * 0.45); ctx.quadraticCurveTo(2, -L * 0.25, 0, 0); ctx.fill();
      }
      ctx.restore();
    };
    wing(1, -3, 0.9, C.wing2);                                        // the far wing, behind
    // tail: a long wedge, fanned a little when gliding
    const fan = 4 * (1 - tuck * 0.6);
    ctx.beginPath(); ctx.moveTo(-8, -2.5); ctx.lineTo(-20, -3 - fan);
    for (let j = 0; j < 4; j++) { const yy = -3 - fan + j * (4.5 + fan * 1.4) / 3; ctx.quadraticCurveTo(-22.5, yy + 0.6, -20.5, yy + (4.5 + fan * 1.4) / 6); }   // feather tips
    ctx.lineTo(-8, 3); ctx.closePath();
    if (!ghost && !far) { const tg = ctx.createLinearGradient(-8, 0, -22, 0); tg.addColorStop(0, '#7c2d12'); tg.addColorStop(1, '#c2410c'); ctx.fillStyle = tg; } else ctx.fillStyle = C.tail;
    ctx.fill();
    if (!ghost && !far) { ctx.strokeStyle = 'rgba(30,10,2,.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-18.3, -2.6 - fan * 0.9); ctx.lineTo(-18.6, 1.6 + fan * 0.4); ctx.stroke(); }
    // legs: tucked back under the tail, or thrust forward, talons spread, to grab
    if (!far) {
      const fx = -6 + 16 * talons, fy = 6 + 4 * talons;
      ctx.strokeStyle = ghost ? C.back : '#eab308'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-2, 4); ctx.lineTo(fx, fy); ctx.stroke();
      if (!ghost) { ctx.strokeStyle = '#111'; ctx.lineWidth = 1.1; for (const da of [-0.9, -0.2, 0.5]) { ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + Math.cos(da) * 3.5, fy + Math.sin(da) * 3.5 + 1, fx + Math.cos(da) * 3 + 0.5, fy + 4); ctx.stroke(); } }
      ctx.lineCap = 'butt';
    }
    // body: dark back, pale barred breast
    ctx.beginPath(); ctx.moveTo(13, -3); ctx.quadraticCurveTo(2, -8, -11, -3); ctx.quadraticCurveTo(-12, 3, -6, 5); ctx.quadraticCurveTo(6, 8, 13, 2.5); ctx.closePath();
    ctx.fillStyle = C.back; ctx.fill();
    if (!ghost) {
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.quadraticCurveTo(6, 7.5, -6, 5); ctx.quadraticCurveTo(0, 2, 13, -0.5); ctx.closePath(); ctx.fillStyle = C.belly; ctx.fill();
      if (!far) { ctx.fillStyle = 'rgba(90,50,20,.6)'; for (let j = 0; j < 4; j++) { ctx.beginPath(); ctx.ellipse(6 - j * 3.4, 3.4 + j * 0.3, 1.3, 0.7, 0.3, 0, Math.PI * 2); ctx.fill(); } }
    }
    // head: dark cap, pale throat, yellow cere, a hooked beak, a hard eye under a heavy brow
    ctx.fillStyle = C.head; ctx.beginPath(); ctx.arc(14.5, -1.5, 5, 0, Math.PI * 2); ctx.fill();
    if (!ghost && !far) {
      ctx.fillStyle = '#efe2c8'; ctx.beginPath(); ctx.moveTo(12, 1.5); ctx.quadraticCurveTo(16, 4.2, 19, 1); ctx.lineTo(17, -0.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.moveTo(18.5, -3.2); ctx.lineTo(20.5, -2.6); ctx.lineTo(20.5, 0.2); ctx.lineTo(18.5, 0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.moveTo(20.3, -2.8); ctx.quadraticCurveTo(25, -2.2, 24.2, 2.6); ctx.quadraticCurveTo(23, 0.8, 20.3, 0.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fde047'; ctx.beginPath(); ctx.arc(16.3, -2.4, 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(16.7 - peek * 0.4, -2.4 + peek * 0.75, 1.05, 0, Math.PI * 2); ctx.fill();   // peek: eyeing the squirrel below
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(17, -2.8, 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#140904'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(13.6, -5); ctx.lineTo(18.8, -3.6); ctx.stroke();   // the brow
    } else if (!ghost) { ctx.fillStyle = '#4a3a44'; ctx.beginPath(); ctx.moveTo(19, -2.5); ctx.lineTo(22.5, -0.5); ctx.lineTo(19, 0.8); ctx.closePath(); ctx.fill(); }
    wing(-1, -1, 1, C.wing);                                          // the near wing, over the body
    ctx.restore();
  }

  /**
   * Flybys (looks only, Math.random): from level HAWK_FROM - 2 a hawk now and then crosses the sky far
   * off, small and hazy, crying in the distance; from HAWK_FROM a big one sometimes sweeps past right
   * in front of you, a blur and a rush of wings. They never touch the squirrel.
   */
  stepFlybys(rdt) {
    const fb = this.flybys || (this.flybys = []);
    if (this.level >= HAWK_FROM - 2) {
      if ((this.farT = (this.farT ?? 4 + Math.random() * 4) - rdt) <= 0) {
        this.farT = 7 + Math.random() * 8;
        const dir = Math.random() < 0.5 ? 1 : -1;
        fb.push({ kind: 'far', x: dir > 0 ? -40 : W + 40, y: 110 + Math.random() * 140, vx: dir * (110 + Math.random() * 50), vy: (Math.random() - 0.5) * 30, t: 0, ph: Math.random() * 6 });
        this.sfx('screech', dir * -0.7, 0.25);
      }
      if (this.level >= HAWK_FROM && !this.hawkNear() && (this.nearT = (this.nearT ?? 9 + Math.random() * 6) - rdt) <= 0) {
        this.nearT = 12 + Math.random() * 10;
        const dir = Math.random() < 0.5 ? 1 : -1;
        fb.push({ kind: 'near', x: dir > 0 ? -70 : W + 70, y: 0, vx: dir * (280 + Math.random() * 60), vy: 0, t: 0, ph: Math.random() * 6, dip: 70 + Math.random() * 40, cried: false });
      }
    }
    const sy = this.pos().y;
    for (const b of fb) {
      b.t += rdt; b.x += b.vx * rdt;
      if (b.kind === 'near') {
        // it sweeps across in a slow dip, closest to the squirrel (above it) mid-screen, then pulls away
        const k = clamp(b.vx > 0 ? (b.x + 70) / (W + 140) : (W + 70 - b.x) / (W + 140), 0, 1), ty = Math.max(CEIL + 50, sy - 115);
        const ny = ty - b.dip * (1 - Math.sin(Math.PI * k)) - (k > 0.5 ? (k - 0.5) * 120 : 0);
        b.vy = b.t > 0 ? (ny - b.y) / Math.max(rdt, 1e-3) : 0; b.y = b.t > rdt ? b.y + (ny - b.y) * Math.min(1, rdt * 8) : ny;
        if (!b.cried && k > 0.45) { b.cried = true; this.sfx('screech', Math.sign(b.vx) * 0.3, 0.55); this.sfx('rush', Math.sign(b.vx), 0.5); }
      } else b.y += b.vy * rdt;
    }
    this.flybys = fb.filter((b) => b.x > -220 && b.x < W + 220 && b.t < 30);
  }

  /** Is a real hawk of this gap about to swoop or swooping (no near flyby then, so it can't be mistaken)? */
  hawkNear() {
    const f = this.fly;
    return this.lv.hawks.some((h) => h.gap === this.from && (!f || f.t < h.tp + HAWK_SPAN + 0.5));
  }

  drawFlybys(ctx, kind) {
    for (const b of this.flybys || []) {
      if (b.kind !== kind) continue;
      const ang = Math.atan2(b.vy, b.vx);
      if (kind === 'far') {
        ctx.globalAlpha = 0.75; this.drawHawk(ctx, b.x, b.y, ang, { flap: Math.sin(b.t * 0.8 + b.ph) > 0.3 ? b.t * 8 : 0, far: true, size: 0.55, bank: 0.2 }); ctx.globalAlpha = 1;
      } else {
        // the hawk passing close, flapping then gliding, its eye on the squirrel: watching for its chance
        const flapping = Math.sin(b.t * 1.4 + b.ph) > -0.2;
        this.drawHawk(ctx, b.x, b.y, Math.atan2(clamp(b.vy, -200, 200), b.vx), { flap: flapping ? b.t * 10 : 0, size: 2.1, bank: 0.15, peek: 1 });
      }
    }
  }

  /**
   * The Great Owl, side-on, flying right: broad rounded wings beating slowly, a pale face disc turned to
   * look at you, ear tufts, burning orange eyes, talons hanging ready. (x, y) is its body's centre.
   */
  drawOwl(ctx, x, y, p) {
    if (x < this.cam - 160 || x > this.cam + W + 160) return;
    const ph = this.t * 4.2, beat = Math.sin(ph), s = 2.2;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    // far wing
    const wingPath = (lift, k) => {
      ctx.beginPath(); ctx.moveTo(6, -4);
      ctx.bezierCurveTo(8, -4 - 22 * lift * k, -4, -36 * lift * k, -22, -34 * lift * k);   // leading edge, rounded
      for (let j = 0; j < 6; j++) { const fx = -22 + j * 3.6, fy = -34 * lift * k + j * 5.2 * lift * k; ctx.quadraticCurveTo(fx - 5, fy + 2 * lift, fx - 1, fy + 5 * lift * k); }
      ctx.quadraticCurveTo(-10, -4, -8, 0); ctx.closePath();
    };
    const lift = 0.25 + 0.75 * (beat * 0.5 + 0.5), down = beat < -0.2;
    ctx.fillStyle = '#3f3428'; wingPath(down ? -0.7 * -beat : lift, 0.95); ctx.fill();
    // tail
    ctx.fillStyle = '#5b4a38'; ctx.beginPath(); ctx.moveTo(-12, -3); ctx.lineTo(-22, -1); ctx.lineTo(-21, 6); ctx.lineTo(-11, 5); ctx.closePath(); ctx.fill();
    // talons
    ctx.strokeStyle = '#78716c'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (const dx of [-2, 3]) { ctx.beginPath(); ctx.moveTo(dx, 9); ctx.lineTo(dx + 4, 17); ctx.stroke(); }
    ctx.strokeStyle = '#111'; ctx.lineWidth = 1.2;
    for (const dx of [-2, 3]) for (const a of [-0.6, 0.2, 1]) { ctx.beginPath(); ctx.moveTo(dx + 4, 17); ctx.lineTo(dx + 4 + Math.cos(a) * 4, 17 + Math.sin(a) * 4); ctx.stroke(); }
    ctx.lineCap = 'butt';
    // body: a big round barrel, mottled
    const bg = ctx.createRadialGradient(3, 2, 2, 0, 0, 17);
    bg.addColorStop(0, '#d6c3a1'); bg.addColorStop(0.6, '#8a6f50'); bg.addColorStop(1, '#4a3b2c');
    ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, 1, 15, 12, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(60,40,24,.55)';
    for (let j = 0; j < 9; j++) { ctx.beginPath(); ctx.ellipse(-6 + (j % 3) * 6, -2 + Math.floor(j / 3) * 5, 1.6, 0.9, 0.4, 0, Math.PI * 2); ctx.fill(); }
    // head, turned to face you
    const hx = 13, hy = -9;
    ctx.fillStyle = '#5b4a38'; ctx.beginPath(); ctx.arc(hx, hy, 10.5, 0, Math.PI * 2); ctx.fill();
    for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + sd * 4, hy - 8); ctx.lineTo(hx + sd * 8.5, hy - 17); ctx.lineTo(hx + sd * 9.5, hy - 6); ctx.closePath(); ctx.fill(); }   // ear tufts
    ctx.fillStyle = '#cdb893'; ctx.beginPath(); ctx.ellipse(hx - 4, hy + 0.5, 5.6, 6.4, 0, 0, Math.PI * 2); ctx.ellipse(hx + 4, hy + 0.5, 5.6, 6.4, 0, 0, Math.PI * 2); ctx.fill();   // face disc
    ctx.strokeStyle = '#3f3428'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hx - 8, hy - 4); ctx.lineTo(hx - 1, hy - 1.5); ctx.moveTo(hx + 8, hy - 4); ctx.lineTo(hx + 1, hy - 1.5); ctx.stroke();   // a frown
    const blink = (this.t % 4.3) < 0.12;
    for (const sd of [-1, 1]) {
      const ex = hx + sd * 4, ey = hy + 0.5;
      if (blink) { ctx.strokeStyle = '#3f3428'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(ex - 3, ey); ctx.lineTo(ex + 3, ey); ctx.stroke(); continue; }
      const glow = ctx.createRadialGradient(ex, ey, 0, ex, ey, 7); glow.addColorStop(0, 'rgba(251,146,60,.9)'); glow.addColorStop(1, 'rgba(251,146,60,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(ex, ey, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(ex, ey, 3.3, 0, Math.PI * 2); ctx.fill();
      const lx = clamp((p.x - x) / 400, -1, 1) * 1.2, ly = clamp((p.y - y) / 300, -1, 1) * 1.2;   // it watches you
      ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(ex + lx, ey + ly, 1.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + lx - 0.6, ey + ly - 0.7, 0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#44403c'; ctx.beginPath(); ctx.moveTo(hx - 1.3, hy + 3); ctx.lineTo(hx + 1.3, hy + 3); ctx.lineTo(hx, hy + 7); ctx.closePath(); ctx.fill();   // beak
    // near wing, over the body
    const wg = ctx.createLinearGradient(0, 0, -20, -30); wg.addColorStop(0, '#8a6f50'); wg.addColorStop(1, '#4a3b2c');
    ctx.fillStyle = wg; wingPath(down ? -0.85 * -beat : lift, 1.1); ctx.fill();
    ctx.strokeStyle = 'rgba(40,28,18,.5)'; ctx.lineWidth = 0.9;
    for (let j = 1; j <= 3; j++) { const L = (down ? -0.85 * -beat : lift) * 1.1; ctx.beginPath(); ctx.moveTo(4 - j * 4, -3); ctx.quadraticCurveTo(-4 - j * 3, -14 * L, -14 - j, -26 * L + j * 4 * L); ctx.stroke(); }
    ctx.restore();
  }

  /** On an owl level: how close it is (a bar that fills red), and the dark closing in from behind. */
  drawOwlHud(ctx, p) {
    const gap = p.x - this.owl.x, near = clamp(1 - (gap - OWL_REACH) / 240, 0, 1);
    if (near > 0) {
      const g = ctx.createLinearGradient(0, 0, W * 0.45, 0);
      g.addColorStop(0, `rgba(10,5,20,${0.55 * near})`); g.addColorStop(1, 'rgba(10,5,20,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W * 0.45, H);
    }
    const sx = this.owl.x - this.cam;
    if (sx < -40) {                                                  // off-screen: its eyes glowing at the left edge
      const y = clamp(this.owl.y - 18, 80, H - 80), a = 0.7 + 0.3 * near, blink = (this.t % 3.1) < 0.12;
      const sh = ctx.createRadialGradient(0, y, 0, 0, y, 60); sh.addColorStop(0, 'rgba(10,5,20,.6)'); sh.addColorStop(1, 'rgba(10,5,20,0)');
      ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(0, y, 60, 0, Math.PI * 2); ctx.fill();
      if (!blink) for (const dx of [12, 32]) {
        const gl = ctx.createRadialGradient(dx, y, 0, dx, y, 14); gl.addColorStop(0, `rgba(251,146,60,${a})`); gl.addColorStop(1, 'rgba(251,146,60,0)');
        ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(dx, y, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(dx, y, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(dx + 1.5, y, 2.4, 0, Math.PI * 2); ctx.fill();
      }
    }
    const x = 16, y = this.windNow ? 66 : 40, w = 130;
    ctx.save(); ctx.fillStyle = 'rgba(20,12,30,.55)'; roundRect(ctx, x, y, w + 34, 20, 10); ctx.fill();
    ctx.font = '14px system-ui'; ctx.textBaseline = 'middle'; ctx.fillText('🦉', x + 6, y + 11);
    ctx.fillStyle = 'rgba(255,255,255,.15)'; roundRect(ctx, x + 28, y + 6, w, 8, 4); ctx.fill();
    ctx.fillStyle = near > 0.7 ? '#ef4444' : near > 0.35 ? '#f97316' : '#fbbf24'; roundRect(ctx, x + 28, y + 6, Math.max(8, w * near), 8, 4); ctx.fill();
    ctx.restore();
  }

  /** A pulsing "!" at the screen's edge when a warning hawk is out of sight. */
  drawEdgeMark(ctx, x, y) {
    const sx = x - this.cam;
    if (sx > 10 && sx < W - 10 && y > 40) return;
    const ex = clamp(sx, 24, W - 24), ey = clamp(y, 56, H - 24);
    ctx.save(); ctx.fillStyle = 'rgba(239,68,68,.9)'; ctx.beginPath(); ctx.arc(ex, ey, 12 + Math.sin(this.t * 20) * 2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '900 16px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', ex, ey + 1); ctx.restore();
  }

  /** Wind: leaves and streaks blowing across the screen (screen coords, looks only: Math.random). */
  drawWind(ctx, rdt, band) {
    const w = this.windNow || 0, gl = this.gusts || (this.gusts = []);
    if (w && Math.random() < Math.abs(w) / 60 * 0.6) {
      const from = w > 0 ? -20 : W + 20;
      gl.push({ x: from, y: CEIL + Math.random() * (FLOOR - CEIL), v: w * (5 + Math.random() * 3), r: Math.random() * 6, leaf: Math.random() < 0.5, t: 0 });
    }
    for (const g of gl) { g.t += rdt; g.x += g.v * rdt; g.y += Math.sin(g.t * 4 + g.r) * 30 * rdt + 20 * rdt; }
    this.gusts = gl.filter((g) => g.t < 3 && g.x > -40 && g.x < W + 40);
    for (const g of this.gusts) {
      if (g.leaf) {
        ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.t * 6 + g.r); ctx.fillStyle = g.r > 3 ? 'rgba(217,119,6,.85)' : 'rgba(132,204,22,.8)';
        ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.4, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      } else {
        ctx.strokeStyle = 'rgba(255,245,230,.28)'; ctx.lineWidth = 1.2; const L = 26 + g.r * 6;
        ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.quadraticCurveTo(g.x - Math.sign(w) * L / 2, g.y - 4, g.x - Math.sign(w) * L, g.y); ctx.stroke();
      }
    }
  }

  /** The HUD arrow: which way the wind blows here and how hard. */
  drawWindArrow(ctx, w) {
    const k = Math.min(1, Math.abs(w) / 60), x = W / 2, y = 48, len = 22 + 26 * k, d = Math.sign(w);
    ctx.save();
    ctx.fillStyle = 'rgba(20,12,30,.5)'; roundRect(ctx, x - 92, y - 13, 184, 26, 13); ctx.fill();
    ctx.fillStyle = w > 0 ? '#86efac' : '#fca5a5'; ctx.font = '700 12px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(w > 0 ? 'TAILWIND' : 'HEADWIND', x - 82, y + 1);
    const ax = x + 30;
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(ax - d * len / 2, y); ctx.lineTo(ax + d * len / 2, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax + d * (len / 2 + 6), y); ctx.lineTo(ax + d * (len / 2 - 4), y - 7); ctx.lineTo(ax + d * (len / 2 - 4), y + 7); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  drawDrafts(ctx) {
    for (const d of this.drafts) {
      const w = d.x1 - d.x0, g = ctx.createLinearGradient(d.x0, 0, d.x1, 0);
      g.addColorStop(0, 'rgba(255,200,120,0)'); g.addColorStop(0.5, 'rgba(255,200,120,.16)'); g.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = g; ctx.fillRect(d.x0, CEIL - 40, w, FLOOR - CEIL + 40);
      // heat shimmer: wavy lines rising, and seeds and petals carried up
      ctx.strokeStyle = 'rgba(255,236,200,.18)'; ctx.lineWidth = 1.2;
      for (let k = 0; k < 4; k++) {
        const y0 = FLOOR - ((this.t * 90 + k * 140) % (FLOOR - CEIL));
        ctx.beginPath();
        for (let j = 0; j <= 6; j++) { const yy = y0 - j * 12, xx = d.x0 + w * (0.2 + k * 0.2) + Math.sin(this.t * 4 + j + k) * 4; j ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); }
        ctx.stroke();
      }
      for (let k = 0; k < 12; k++) {
        const y = FLOOR - ((this.t * (60 + (k % 4) * 25) + k * 53) % (FLOOR - CEIL)), x = d.x0 + w * ((k * 0.37) % 1) + Math.sin(this.t * 2 + k) * 6;
        ctx.fillStyle = k % 3 ? 'rgba(255,247,230,.7)' : 'rgba(251,207,232,.75)';
        ctx.beginPath(); ctx.ellipse(x, y, k % 3 ? 1.6 : 3.5, k % 3 ? 1.6 : 1.8, this.t * 2 + k, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  /** A tall emergent tree: a trunk rising out of the crowns below to its own crown above. */
  drawTree(ctx, tr) {
    const x = tr.tx, h = (n) => Math.abs(Math.sin(x * 0.013 + n * 12.9898) * 43758.5453) % 1;   // the same lumps every frame
    const g = ctx.createLinearGradient(x, 0, x + TW, 0);
    g.addColorStop(0, '#4a3022'); g.addColorStop(0.35, '#9a6a44'); g.addColorStop(0.6, '#7a5236'); g.addColorStop(1, '#3a2418');
    ctx.fillStyle = 'rgba(40,20,30,.3)'; ctx.fillRect(x + TW, 0, 9, FLOOR);
    ctx.fillStyle = g; ctx.fillRect(x, 0, TW, FLOOR + 6);
    ctx.fillStyle = 'rgba(255,214,150,.35)'; ctx.fillRect(x + TW - 7, 0, 3, FLOOR);   // the sunset catching its far edge
    ctx.strokeStyle = 'rgba(30,15,10,.45)'; ctx.lineWidth = 1.5;
    for (let y = 30 + (x % 37); y < FLOOR; y += 44) { ctx.beginPath(); ctx.moveTo(x + 5, y); ctx.quadraticCurveTo(x + TW / 2, y + 9, x + TW - 4, y + 3); ctx.stroke(); }
    ctx.fillStyle = 'rgba(132,204,22,.35)';
    for (let y = 120 + (x % 53); y < FLOOR - 60; y += 130) { ctx.beginPath(); ctx.ellipse(x + 7, y, 6, 15, 0, 0, Math.PI * 2); ctx.fill(); }
    // its crown, up at the top
    for (let k = 0; k < 9; k++) {
      const cx = x + TW / 2 + (h(k) - 0.5) * 150, cy = 10 + h(k + 20) * 60, r = 26 + h(k + 40) * 22;
      ctx.fillStyle = `hsl(${105 + h(k + 60) * 30}, 38%, ${16 + h(k + 80) * 8}%)`; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,190,110,.22)'; ctx.beginPath(); ctx.arc(cx + r * 0.3, cy - r * 0.3, r * 0.5, 0, Math.PI * 2); ctx.fill();
    }
    if (tr.land) this.drawBranch(ctx, tr.land.x0, x + 4, tr.land.y, -1, tr.nest);
    if (tr.low) this.drawBranch(ctx, tr.low.x0, x + 4, tr.low.y, -1, false);
    if (tr.hollow) {                                               // a hollow to stash acorns in (it glows while the cheeks are full of them)
      const hx = x + TW / 2, hy = tr.land.y - 70, glow = this.pouch?.length ? 0.35 + 0.25 * Math.sin(this.t * 5) : 0;
      if (glow) { ctx.fillStyle = `rgba(253,224,71,${glow})`; ctx.beginPath(); ctx.ellipse(hx, hy, 20, 26, 0, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#5b3a1f'; ctx.beginPath(); ctx.ellipse(hx, hy, 12, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1c0f06'; ctx.beginPath(); ctx.ellipse(hx, hy + 1, 8, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.ellipse(hx - 2, hy + 9, 3, 3.6, 0, 0, Math.PI * 2); ctx.fill();   // an acorn peeping out
    }
    if (tr.launch) this.drawBranch(ctx, x + TW - 4, x + TW + 46, tr.launch.y, 1, false);
  }

  /** A branch from x0 to x1 whose top is at y; dir = which way it grows from the trunk. */
  drawBranch(ctx, x0, x1, y, dir, nest) {
    ctx.fillStyle = '#8a5e3a';
    ctx.beginPath();
    ctx.moveTo(x0, y); ctx.lineTo(x1, y - (dir < 0 ? 4 : 0)); ctx.lineTo(x1, y + 12); ctx.quadraticCurveTo((x0 + x1) / 2, y + 12, x0, y + 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,214,150,.35)'; ctx.fillRect(Math.min(x0, x1), y, Math.abs(x1 - x0), 2);
    if (dir < 0 && !this.landed) {                                      // the sweet spot for a perfect landing: a glowing patch of moss
      const mid = (x0 + x1 - 4) / 2, half = (x1 - 4 - x0) * 0.22, glow = 0.35 + 0.15 * Math.sin(this.t * 3);
      ctx.fillStyle = `rgba(253,224,71,${glow})`; ctx.beginPath(); ctx.ellipse(mid, y + 1, half, 3.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(163,230,53,.8)'; for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.ellipse(mid + k * half * 0.4, y - 0.5, 3, 1.6, 0, 0, Math.PI * 2); ctx.fill(); }
    }
    const tip = dir < 0 ? x0 : x1;
    ctx.fillStyle = '#5b7a1f';
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(tip + dir * (k * 5 - 4), y - 6 + (k % 2) * 8, 10, 5, dir * (0.5 + k * 0.3), 0, Math.PI * 2); ctx.fill(); }
    if (nest) {
      const nx = (x0 + x1) / 2 + 6;
      ctx.fillStyle = '#7c5a2e'; ctx.beginPath(); ctx.ellipse(nx, y - 6, 32, 14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b08850'; ctx.lineWidth = 2;
      for (let k = 0; k < 7; k++) { ctx.beginPath(); ctx.moveTo(nx - 30 + k * 9, y - 14); ctx.lineTo(nx - 24 + k * 9, y + 2); ctx.stroke(); }
      ctx.fillStyle = '#3b2a1a'; ctx.beginPath(); ctx.ellipse(nx, y - 14, 22, 6, 0, 0, Math.PI * 2); ctx.fill();
      // a little one peeking out, waiting
      if (!this.landed) {
        const bob = Math.sin(this.t * 3) * 2;
        ctx.fillStyle = '#a16207'; ctx.beginPath(); ctx.arc(nx - 4, y - 19 + bob, 6, Math.PI, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(nx - 7, y - 21 + bob, 1.4, 0, Math.PI * 2); ctx.arc(nx - 1, y - 21 + bob, 1.4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#f472b6'; for (let p = 0; p < 5; p++) { const a = p * 1.256; ctx.beginPath(); ctx.ellipse(nx + 24 + Math.cos(a) * 4, y - 22 + Math.sin(a) * 4, 4, 2.6, a, 0, Math.PI * 2); ctx.fill(); }
    }
    if (nest) {                                                          // the Iceman, waiting by the nest (he is following the emerald through the jungle)
      drawIcemanCameo(ctx, x1 - 16, y, { h: 44, t: this.t, face: -1, cheer: this.landed ? 1 : 0, say: this.landed ? 'NICE!' : '', heat: 0.4 });
    }
  }

  /** A firefly ring: a loose circle of glowing fireflies, drifting and pulsing. */
  drawRing(ctx, r) {
    const pulse = 0.75 + 0.25 * Math.sin(this.t * 3 + r.x);
    const g = ctx.createRadialGradient(r.x, r.y, RING_R * 0.4, r.x, r.y, RING_R * 1.5);
    g.addColorStop(0, 'rgba(217,249,157,0)'); g.addColorStop(0.6, `rgba(217,249,157,${0.32 * pulse})`); g.addColorStop(1, 'rgba(217,249,157,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(r.x, r.y, RING_R * 1.5, 0, Math.PI * 2); ctx.fill();
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2 + this.t * 0.6, rr = RING_R + Math.sin(this.t * 2.3 + k * 1.7) * 3;
      const x = r.x + Math.cos(a) * rr, y = r.y + Math.sin(a) * rr, on = 0.5 + 0.5 * Math.sin(this.t * 5 + k * 2.1);
      ctx.fillStyle = `rgba(236,252,203,${0.35 + 0.65 * on})`; ctx.beginPath(); ctx.arc(x, y, 2.2 + on * 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  /**
   * A leafy bough hanging down from the crowns above. A swinging one (o.sw) is drawn exactly where the
   * rules put it while you fly its gap (its swing runs on flight time); elsewhere it eases towards where
   * it will be at the leap, so it never jumps.
   */
  drawBough(ctx, o, rdt = 0) {
    let off = 0;
    if (o.sw) {
      const here = o.gap === this.from;
      const want = here && this.fly ? swayAt(o, this.fly.t) : here ? swayAt(o, 0) + Math.sin(this.t * 2) * 1.5 : swayAt(o, this.t);
      o.disp = here && this.fly ? want : (o.disp ?? want) + (want - (o.disp ?? want)) * Math.min(1, rdt * 5);
      off = o.disp;
    }
    const cx = (o.x0 + o.x1) / 2 + off, w = o.x1 - o.x0, sway = Math.sin(this.t * 1.2 + o.x0) * 2, ox0 = o.x0 + off;
    ctx.strokeStyle = '#4a3022'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(cx - off - 10, 0); ctx.quadraticCurveTo(cx - off * 0.3 + 6, (o.y1 - 20) * 0.5, cx + sway, o.y1 - 20); ctx.stroke();   // hung from a fixed point: the swing is at the bottom
    ctx.strokeStyle = 'rgba(77,124,15,.8)'; ctx.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) { const vx = o.x0 + 6 + k * (w - 12) / 2; ctx.beginPath(); ctx.moveTo(vx, 30); ctx.quadraticCurveTo(vx + off * 0.4 + Math.sin(this.t + k) * 4, (30 + o.y1) / 2, vx + off + sway, o.y1 - 4); ctx.stroke(); }
    for (let k = 0; k < 7; k++) {
      const lx = ox0 + w * (k / 6) + sway, ly = o.y1 - 12 + (k % 2) * 5;
      ctx.fillStyle = k % 2 ? '#3f6212' : '#4d7c0f'; ctx.beginPath(); ctx.ellipse(lx, ly, 12, 8, 0.3 * (k - 3), 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,190,110,.25)'; ctx.beginPath(); ctx.ellipse(cx + 8 + sway, o.y1 - 18, w * 0.4, 5, 0, 0, Math.PI * 2); ctx.fill();
  }

  /** A dead snag: a bare grey spire standing up out of the crowns below. */
  drawSnag(ctx, o) {
    const w = o.x1 - o.x0, cx = (o.x0 + o.x1) / 2;
    const g = ctx.createLinearGradient(o.x0, 0, o.x1, 0);
    g.addColorStop(0, '#4b4450'); g.addColorStop(0.5, '#8a8090'); g.addColorStop(1, '#3d3742');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(o.x0, FLOOR + 10); ctx.lineTo(o.x0 + w * 0.2, o.y0 + 16); ctx.lineTo(cx - 2, o.y0); ctx.lineTo(cx + 5, o.y0 + 9); ctx.lineTo(o.x0 + w * 0.8, o.y0 + 14); ctx.lineTo(o.x1, FLOOR + 10); ctx.fill();
    // broken-off branches poking out
    ctx.strokeStyle = '#6e6575'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const y = o.y0 + 40 + k * 55; if (y > FLOOR - 30) break;
      const sd = k % 2 ? 1 : -1;
      ctx.beginPath(); ctx.moveTo(cx + sd * w * 0.25, y); ctx.lineTo(cx + sd * (w * 0.25 + 16), y - 12); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,214,150,.3)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(o.x0 + w * 0.75, o.y0 + 16); ctx.lineTo(o.x1 - 3, FLOOR); ctx.stroke();
  }

  drawAcorn(ctx, x, y, gold = false) {
    const bob = Math.sin(this.t * 3 + x) * 2, glow = (gold ? 0.4 : 0.25) + 0.15 * Math.sin(this.t * 4 + x);
    ctx.fillStyle = gold ? `rgba(253,224,71,${glow})` : `rgba(255,214,120,${glow})`; ctx.beginPath(); ctx.arc(x, y + bob, gold ? 17 : 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = gold ? '#facc15' : '#b45309'; ctx.beginPath(); ctx.ellipse(x, y + 3 + bob, 6, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    if (gold) { const tw = (Math.sin(this.t * 7 + x) + 1) / 2; ctx.strokeStyle = `rgba(255,255,255,${0.4 + 0.6 * tw})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x + 9, y - 10 + bob); ctx.lineTo(x + 15, y - 10 + bob); ctx.moveTo(x + 12, y - 13 + bob); ctx.lineTo(x + 12, y - 7 + bob); ctx.stroke(); }
    ctx.fillStyle = gold ? '#a16207' : '#78350f'; ctx.beginPath(); ctx.ellipse(x, y - 3 + bob, 7.5, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 6 + bob); ctx.lineTo(x + 2, y - 10 + bob); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.arc(x - 2, y + 1 + bob, 1.5, 0, Math.PI * 2); ctx.fill();
  }

  /** The flying squirrel, posed by stepPose: gliding with its skin spread and rippling, tucked into
   *  a dive, braking to land, crouching and wiggling to leap, sitting, nibbling, or scampering. */
  drawSquirrel(ctx, p) {
    const gold = this.s.gold, f = this.fly, P = this.pose;
    const C = {
      fur: gold ? '#f59e0b' : '#9a6a3a', dark: gold ? '#b45309' : '#5e3b1d', belly: gold ? '#fde68a' : '#f5e6cc',
      skin: gold ? 'rgba(251,191,36,.9)' : 'rgba(150,104,62,.92)', edge: gold ? '#fde68a' : '#e8d4b0',
    };
    ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1.35, 1.35);
    if (f && !this.knock) this.drawGliding(ctx, P, C);
    else if (this.knock) { ctx.rotate(this.knock.t * 12); this.drawSitting(ctx, P, C, 0); }
    else if (this.climb && this.climb.t / CLIMB_T > 0.25 && this.climb.t / CLIMB_T < 0.8) { ctx.rotate(-Math.PI / 2); this.drawSitting(ctx, P, C, Math.abs(Math.sin(this.t * 20)) * 3); }
    else this.drawSitting(ctx, P, C, this.climb ? Math.abs(Math.sin(this.t * 20)) * 3 : 0);
    ctx.restore();
  }

  drawGliding(ctx, P, C) {
    const k = P.spread, b = P.brake, t = this.t;
    ctx.rotate(P.tilt - b * 0.5);
    // wrists and ankles: spread wide in a glide, tucked in a dive, legs swung forward to brake
    const fw = (sd) => ({ x: 12 + 6 * k + 8 * b, y: sd * (4 + 14 * k - 6 * b) });
    const bk = (sd) => ({ x: -10 - 4 * k + 10 * b, y: sd * (4 + 12 * k - 4 * b) });
    // the skin between them, rippling in the wind
    ctx.fillStyle = C.skin;
    ctx.beginPath();
    const A = fw(-1), Bk = bk(-1), Bk2 = bk(1), A2 = fw(1);
    ctx.moveTo(8, -3); ctx.lineTo(A.x, A.y);
    ctx.quadraticCurveTo((A.x + Bk.x) / 2, A.y - 3 * k + Math.sin(t * 22) * 2.2 * k, Bk.x, Bk.y);
    ctx.lineTo(-8, -3); ctx.lineTo(-8, 3); ctx.lineTo(Bk2.x, Bk2.y);
    ctx.quadraticCurveTo((A2.x + Bk2.x) / 2, A2.y + 3 * k + Math.sin(t * 22 + 1.7) * 2.2 * k, A2.x, A2.y);
    ctx.lineTo(8, 3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = C.edge; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.quadraticCurveTo((A.x + Bk.x) / 2, A.y - 3 * k + Math.sin(t * 22) * 2.2 * k, Bk.x, Bk.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(A2.x, A2.y); ctx.quadraticCurveTo((A2.x + Bk2.x) / 2, A2.y + 3 * k + Math.sin(t * 22 + 1.7) * 2.2 * k, Bk2.x, Bk2.y); ctx.stroke();
    // paws at the corners
    ctx.fillStyle = C.dark;
    for (const q of [A, A2, Bk, Bk2]) { ctx.beginPath(); ctx.arc(q.x, q.y, 2, 0, Math.PI * 2); ctx.fill(); }
    // the flat fluffy tail, steering
    ctx.save(); ctx.translate(-12, 0); ctx.rotate(P.tail);
    ctx.fillStyle = C.fur; ctx.beginPath(); ctx.ellipse(-12, 0, 14, 5 + 1.5 * k, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.dark; ctx.beginPath(); ctx.ellipse(-22, 0, 5, 3 + k, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // body
    ctx.fillStyle = C.fur; ctx.beginPath(); ctx.ellipse(0, 0, 13, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.belly; ctx.beginPath(); ctx.ellipse(1, 1.5, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
    // head: ears back in the wind, a big dark eye, whiskers
    ctx.fillStyle = C.fur; ctx.beginPath(); ctx.ellipse(14, -1, 7, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(11, -6, 2.4, 4.2, -1.1 + P.ear * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(16.5, -2.5, 2.9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(17.5, -3.4, 1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3f2a14'; ctx.beginPath(); ctx.arc(20.6, 0.2, 1.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,20,10,.5)'; ctx.lineWidth = 0.6;
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(19, 1); ctx.lineTo(25, 1 + d * 2.5); ctx.stroke(); }
  }

  /** Sitting up side-on (facing right): crouching, wiggling, nibbling, looking about. hop lifts it. */
  drawSitting(ctx, P, C, hop) {
    const t = this.t, wig = this.preT > 0 ? Math.sin(t * 70) * 1.6 : 0;
    ctx.translate(wig, -hop - 4);
    ctx.scale(1 + 0.12 * P.crouch + 0.08 * P.grab, 1 - 0.22 * P.crouch - 0.1 * P.grab);
    ctx.translate(0, 4 * P.crouch);
    // tail: curled up over the back, with a little flick now and then
    ctx.save(); ctx.translate(-7, 4); ctx.rotate(-0.4 - P.ear * 0.25 + Math.sin(t * 2) * 0.05 + P.crouch * 0.5);
    ctx.fillStyle = C.fur; ctx.beginPath(); ctx.ellipse(-4, -12, 6.5, 14, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.dark; ctx.beginPath(); ctx.ellipse(-3, -24, 4, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // body and haunch
    ctx.fillStyle = C.fur; ctx.beginPath(); ctx.ellipse(0, 3, 9, 10.5, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.dark; ctx.beginPath(); ctx.ellipse(-3, 9, 6, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.belly; ctx.beginPath(); ctx.ellipse(4, 4, 4.5, 7, 0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.dark; ctx.beginPath(); ctx.ellipse(4, 12.5, 4.5, 1.8, 0, 0, Math.PI * 2); ctx.fill();   // feet
    // head (nods down to nibble, turns to look)
    ctx.save(); ctx.translate(4, -8); ctx.rotate(P.look * 0.6 + P.nib * 0.35 + (P.nib > 0.5 ? Math.sin(t * 24) * 0.05 : 0));
    // front paws: up at the mouth holding an acorn when nibbling, down on the branch otherwise
    ctx.fillStyle = C.dark;
    if (P.nib > 0.3) {
      ctx.beginPath(); ctx.arc(6, 6, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.ellipse(8.5, 4.5, 2.8, 3.4, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#78350f'; ctx.beginPath(); ctx.ellipse(8.2, 2, 3.2, 1.6, 0.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = C.fur; ctx.beginPath(); ctx.ellipse(0, 0, 7, 6.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-2.5, -6, 2.4, 4.2, -0.35 - P.ear * 0.5, 0, Math.PI * 2); ctx.fill();   // ear, twitching
    ctx.fillStyle = C.belly; ctx.beginPath(); ctx.ellipse(-2.4, -5.5, 1, 2.4, -0.35 - P.ear * 0.5, 0, Math.PI * 2); ctx.fill();
    const blink = (t % 3.7) < 0.12;
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(2.8, -1.2, 2.7, blink ? 0.5 : 2.9, 0, 0, Math.PI * 2); ctx.fill();
    if (!blink) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(3.8, -2.2, 0.9, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#3f2a14'; ctx.beginPath(); ctx.arc(7, 1, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,20,10,.45)'; ctx.lineWidth = 0.6;
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(6, 1.5); ctx.lineTo(11, 1.5 + d * 2 + (P.nib > 0.5 ? Math.sin(t * 24) : 0)); ctx.stroke(); }
    ctx.restore();
    if (P.nib <= 0.3) { ctx.fillStyle = C.dark; ctx.beginPath(); ctx.arc(7, 9 - P.grab * 4, 2, 0, Math.PI * 2); ctx.fill(); }   // a front paw (reaching to grip on landing)
  }
}
