// ─────────────────────────────────────────────────────────────
//  PINBALL BLAST 3D — game 15 (Zone 3 · Master)
//  The ball physics below run on the flat 480 × 720 table exactly as before;
//  scene3d.js leans the table back in 3D and draws walls, bumpers, flippers,
//  slingshots, targets, the UFO and a chrome ball as lit 3D shapes.
//  A full neon pinball table: flippers, plunger, pop bumpers, slingshots,
//  a drop-target bank, a kick-out saucer, N·E·O·N rollover lanes, a spinner,
//  and a UFO that patrols the top of the table. Classic electro-mechanical
//  sounds (chime bells, pops, knocker) are synthesised live.
//
//  Each level is a MISSION against the clock — run out of time and you lose a ball.
//  Two saucer shots LOCK balls and start MULTIBALL (UFO hits = JACKPOTS).
//    L1–6 kickback, L1–9 centre post            L4+ ball save shrinks to 2.5 s
//    L7+  harder slings                         L8+ a roaming bumper
//    L9+  BLACK HOLES open and swallow balls    L10+ two objectives at once, L14+ three
//  CHAOS every 9–14 s: 👻 ghost ball (L2) · 🌋 earthquake (L3) · 🧲 magnet (L4) · 🔀 reversed flippers (L11) · ⚡ flipper glitch (L13)
//  (The table was eased for Zone 3's band on 7 Dec 2026: see startLevel and missionsFor.)
//  Hidden 🚪 trap doors from L2 (secret passage to the top… or down the chute) · 🌀 teleport portals from L4
//  Every 5th level: ★ MULTIBALL FRENZY — 3 balls, 15 s, drains don't count.
// ─────────────────────────────────────────────────────────────
import { runGame, roundRect, progressBar, clamp } from '../../assets/js/engine.js';
import * as S from './scene3d.js';

const ID = 'pinball-blast';
const UFO_Y = 206;
const SPINNER = { x1: 22, x2: 60, y: 266 };
const POST = { x: 220, y: 682, r: 5 };
const PORTALS = [{ x: 118, y: 432, col: '#22d3ee' }, { x: 356, y: 360, col: '#f472b6' }];
const DOOR_SPOTS = [[150, 410], [292, 410], [112, 250], [338, 250], [168, 180], [276, 180], [130, 540], [310, 540]];
// Chaos events: something crazy every few seconds (the pool grows with the level)
const CHAOS = {
  ghost:   { from: 2, dur: 3.5, label: '👻 GHOST BALL!',   col: '#e2e8f0' },
  quake:   { from: 3, dur: 3.5, label: '🌋 EARTHQUAKE!',   col: '#fb923c' },
  magnet:  { from: 4, dur: 4,   label: '🧲 MAGNET!',       col: '#f87171' },
  reverse: { from: 11, dur: 3.5, label: '🔀 FLIPPERS REVERSED!', col: '#a78bfa' },
  glitch:  { from: 13, dur: 2.5, label: '⚡ FLIPPER GLITCH!', col: '#fde047' },
};
const W = 480, H = 720;
const R = 9;                                  // ball radius
const MAX_SPEED = 2300;                       // px/s: the ball's speed cap
const MAGNET_TOP = 338 + 24 + R + 1;          // the highest a magnet opens: just clear of the middle pop bumper (y 338, r 24)
const LANE_X = 442, LANE_Y = 660;             // plunger rest spot
const TAU = Math.PI * 2;

// ── 3D models (mesh coords: x across, y = −height, z = along the table) ──
const bumperCache = new Map();
/** pop bumper: dark base ring, coloured skirt, chrome cap ring, glowing top. mats 0 colour · 1 dark · 2 chrome · 3 glow */
const BUMPER = (r) => {
  if (!bumperCache.has(r)) { const m = S.mk(); S.latheY(m, [[0, r + 2], [-5, r + 2], [-5, r - 2], [-15, r - 2], [-18, r - 5], [-18, 0.01]], 12, (b) => [1, 1, 0, 2, 3][b]); bumperCache.set(r, m); }
  return bumperCache.get(r);
};
const PEG = (() => { const m = S.mk(); S.latheY(m, [[0, 6], [-14, 5], [-16, 3], [-16, 0.01]], 10, (b) => (b ? 2 : 0)); return m; })();
/** the UFO: a flying saucer with a ring of lights and a glass dome. mats 0 hull · 1 underside · 2 glass · 3 lights */
const SAUCER3D = (() => { const m = S.mk(); S.latheY(m, [[4, 0.01], [2, 14], [0, 24], [-3, 24], [-5, 13], [-6, 11], [-12, 9], [-15, 4], [-16, 0.01]], 16, (b, i) => [1, 1, i % 2 ? 3 : 0, 0, 0, 2, 2, 2][b]); return m; })();

// ── Table geometry ───────────────────────────────────────────
const WALLS = [];                             // [x1, y1, x2, y2, bounce]
const wall = (pts, e = 0.45) => { for (let i = 0; i < pts.length - 1; i++) WALLS.push([...pts[i], ...pts[i + 1], e]); };
// outer shell with an elliptical top
const arc = [];
for (let i = 0; i <= 28; i++) { const t = Math.PI - (i / 28) * Math.PI; arc.push([240 + Math.cos(t) * 220, 232 - Math.sin(t) * 172]); }
wall([[20, 740], [20, 232], ...arc.slice(1, -1), [460, 232], [460, 740]]);
wall([[424, 740], [424, 262]]);                                   // shooter-lane divider
wall([[62, 470], [62, 582], [137, 627]], 0.3);                    // left inlane guide
wall([[378, 470], [378, 582], [303, 627]], 0.3);                  // right inlane guide
// top lane dividers
for (const x of [130, 175, 220, 265, 310]) wall([[x, 116], [x, 152]], 0.3);
const LANES = [152, 197, 242, 287];
// slingshots: [A, B, C] — the A→C face kicks
const SLINGS = [
  { a: [96, 470], b: [96, 556], c: [134, 584], dir: 1 },
  { a: [344, 470], b: [344, 556], c: [306, 584], dir: -1 },
];
for (const sl of SLINGS) wall([sl.a, sl.b, sl.c], 0.3);
const BUMPERS = [{ x: 160, y: 262, r: 24 }, { x: 282, y: 262, r: 24 }, { x: 221, y: 338, r: 24 }];
const TARGETS = [0, 1, 2, 3, 4].map((i) => ({ x: 408, y: 300 + i * 27, h: 22 }));
const SAUCER = { x: 76, y: 322, r: 14 };
const GATE = [424, 262, 458, 214];

const MISSIONS = {
  lanes:   { label: 'Light N·E·O·N', icon: '💡', short: 'NEON' },
  targets: { label: 'Drop target banks', icon: '🎯', short: 'Banks' },
  bumpers: { label: 'Pop bumpers', icon: '💥', short: 'Pops' },
  saucer:  { label: 'Saucer shots', icon: '🕳️', short: 'Saucer' },
  ufo:     { label: 'Hit the UFO', icon: '🛸', short: 'UFO' },
  spinner: { label: 'Spin the spinner', icon: '🌀', short: 'Spins' },
};
function missionsFor(level, rng) {
  const fixed = { 1: ['bumpers'], 2: ['targets'], 3: ['ufo'], 4: ['spinner', 'bumpers'], 6: ['lanes', 'ufo'], 7: ['targets', 'spinner'], 8: ['saucer', 'ufo'], 9: ['bumpers', 'ufo'] };
  let list = fixed[level];
  if (!list) { const all = Object.keys(MISSIONS), k = level >= 14 ? 3 : 2; while (all.length > k) all.splice(rng.int(0, all.length - 1), 1); list = all; }
  const need = { lanes: 1 + Math.floor(level / 12), targets: 1 + Math.floor(level / 12), bumpers: 15 + level, saucer: 1 + Math.floor(level / 8), ufo: 2 + Math.floor(level / 6), spinner: 25 + level };
  return list.map((id) => ({ id, need: need[id], have: 0 }));
}

runGame({
  id: ID,
  width: W,
  height: H,
  lives: 3,
  detail: true,                      // offers the 🖥 Graphics HIGH / LOW switch (LOW drops glows and star art)
  comboWindow: 2.5,
  comboStep: 4,
  maxMultiplier: 4,
  bonusTime: 15,
  music: { bpm: 144, style: 'major', lead: 'sawtooth', arp: [0, 1, 2, 4, 2, 1, 3, 2], oct: [12, 12, 12, 12, 24, 12, 12, 12], bass: 'drive' },
  levelClearPoints: (level, bonus) => (bonus ? 0 : level * 500),
  levelInfo(level, bonus) {
    if (bonus) return '★ MULTIBALL FRENZY! Three balls, 15 seconds, and drains don\'t count. Smash everything!';
    const m = missionsFor(level, { int: () => 0 }).map((x) => MISSIONS[x.id].label).join(' + ');
    const extra = {
      2: '⚠️ CHAOS begins: 👻 the ball can vanish! 🚪 Hidden trap doors lurk somewhere on the table…',
      3: '🛸 A UFO patrols the top. 🌋 Earthquakes tilt the table!',
      4: '🌀 Teleport portals and 🧲 magnets!',
      7: 'The kickback is gone. Harder slingshots!',
      8: 'One bumper roams the table.',
      9: '🕳️ BLACK HOLES open up — keep the ball away! The centre post is gone.',
      11: '🔀 Watch out — your flippers can get REVERSED!',
      13: '⚡ Flipper glitches!',
    }[level] || '';
    if (level === 1) return `Flippers: ← → (or A / D, or tap left/right). Hold SPACE (or touch) to launch. Beat the clock! Mission: ${m}`;
    return level >= 14 ? 'Three objectives at once — beat the clock!' : level >= 10 ? `${extra} Two objectives at once — beat the clock!` : `${extra} Mission: ${m} — beat the clock!`;
  },
  create: (shell) => new Pinball(shell),
});

class Pinball {
  constructor(s) {
    this.s = s; this.t = 0;
    this.flippers = [
      { px: 140, py: 640, side: 1, a: 0.5, prev: null, key: 'left' },
      { px: 300, py: 640, side: -1, a: 0.5, prev: null, key: 'right' },
    ];
    this.lights = Array.from({ length: 14 }, (_, i) => ({ ph: i * 0.45 }));
    this.cam = new S.TableCam(W, H, { pivot: 640, tilt: 22, dist: 1100, centreY: 400, fitBottomY: 735, fitHalfWidth: 245 });
    this.ballSpr = S.ballSprite(false); this.goldSpr = S.ballSprite(true);
    this.startLevel(1, false);
  }

  reset() { this.extraGiven = false; }

  startLevel(level, bonus) {
    this.clearLater();
    const s = this.s;
    this.level = level; this.bonus = bonus;
    // The Zone 3 retune (7 Dec 2026, owner: "ease it", rework the table from level 6): the average
    // player lost 4-14 balls a level from level 7. Until then the ball sped up to 1.5x (now 1.1x),
    // slings kicked up to +110 (+60), the ball save went at level 10 (2.5 s on every level from 4
    // now), the outlane gaps widened to 24 px from level 7 (20 px), the kickback and centre post went
    // at level 4 (7 and 10), black holes opened from level 6 every 9-18 s (level 9, every 14-22 s),
    // chaos came every 5-15 s (9-17 s) with reversed flippers from level 5 for 5 s (level 11, 3.5 s)
    // and glitches from 7 (13), the clock gave 45-96 s (75-107 s) and 40 s after a time-up (60 s),
    // and from level 9 three missions came at once (two until 13) with bigger targets (missionsFor).
    this.grav = 860 * Math.min(1.1, s.speed(0.035));
    this.flen = 68;
    this.slingKick = 420 + Math.min(60, level * 5);
    this.saveTime = bonus ? 99 : level <= 3 ? 5 : 2.5;
    this.post = bonus || level <= 9;
    // outlane pinches: closed early on, then a gap opens by the outer wall (ball = 18 px)
    //   the low end of each pinch overhangs its inlane guide, so a ball rolling off it is fed to the flipper;
    //   only a ball hugging the outer wall can slip through the gap next to the wall.
    const gap = bonus || level <= 3 ? 0 : 20;
    this.pinchWalls = [[20 + gap, 426, 68, 462, 0.3], [424 - gap, 426, 372, 462, 0.3]];
    this.kickback = !bonus && level <= 6;
    this.holes = !bonus && level >= 9;
    this.hole = null; this.holeT = 6;
    this.chaos = null; this.chaosT = bonus ? 99 : 8;
    this.gx = 0; this.deadFlipper = -1; this.magnet = null;
    this.portals = !bonus && level >= 4; this.portalCool = 0;
    // hidden trap doors (from level 2): invisible until a ball finds one
    const spots = DOOR_SPOTS.slice();
    this.doors = [];
    const nDoors = bonus || level < 2 ? 0 : level < 6 ? 2 : 3;
    for (let i = 0; i < nDoors; i++) { const [x, y] = spots.splice(s.rng.int(0, spots.length - 1), 1)[0]; this.doors.push({ x, y, found: false, open: 0 }); }
    this.roam = !bonus && level >= 8;
    this.ufo = { x: 220, dir: 1, speed: 55 + level * 5, flash: 0, cool: 0 };
    this.spin = 0; this.spinA = 0; this.spinTick = 0;
    this.locks = 0; this.multiball = false;
    this.mTimeMax = bonus ? 0 : Math.max(75, 110 - level * 3);
    this.mTime = this.mTimeMax;
    this.missions = bonus ? [] : missionsFor(level, s.rng);
    this.lanesLit = [false, false, false, false];
    this.targetsDown = [false, false, false, false, false];
    this.bumperFlash = [0, 0, 0]; this.slingFlash = [0, 0];
    this.balls = [];
    this.gateOpen = true;
    this.frenzyJackpots = 0;
    this.bumpers = BUMPERS.map((b) => ({ ...b, x0: b.x }));
    this.newBall();
    if (bonus) { for (let i = 0; i < 2; i++) this.addBall(LANE_X, 300 + i * 40, -60 - i * 40, -300); this.launchBall(this.balls[0], 1); }
  }

  newBall() {
    this.balls = this.balls.filter((b) => b.inPlay);
    this.plungerBall = { x: LANE_X, y: LANE_Y, vx: 0, vy: 0, inPlay: false, saveUntil: 0, stuck: 0 };
    this.balls.push(this.plungerBall);
    this.charge = 0; this.charging = false;
    this.gateOpen = true;
  }
  addBall(x, y, vx, vy) {
    const b = { x, y, vx, vy, inPlay: true, saveUntil: this.t + this.saveTime, stuck: 0 };
    this.balls.push(b);
    return b;
  }

  // ── Input ──────────────────────────────────────────────────
  onAction(a, x) {
    if (a === 'press' && x !== undefined) this.pointerX = x;
    if (a === 'up') this.nudge();
  }
  onPointerMove(x) { this.pointerX = x; }

  flipperDown(f) {
    const inp = this.s.input;
    if (this.deadFlipper === this.flippers.indexOf(f)) return false;               // ⚡ glitch: this one is dead
    const rev = this.chaos?.kind === 'reverse';
    const key = rev ? (f.key === 'left' ? 'right' : 'left') : f.key;
    if (inp.isDown(key)) return true;
    if (this.plungerBall) return false;
    // every finger down counts, so both flippers can be held at once on a phone
    const wantLeft = (f.side > 0) !== rev;
    if (inp.pointers.size) { for (const q of inp.pointers.values()) if ((q.x < W / 2) === wantLeft) return true; return false; }
    if (inp.pointer.down) return (this.pointerX < W / 2) === wantLeft;
    return false;
  }

  nudge() {
    // a gentle table nudge (up arrow / W). Too many in a row = TILT.
    const s = this.s;
    this.nudges = (this.nudges || 0) + 1;
    this.nudgeT = 2;
    if (this.nudges > 3) { s.fx.text(...this.sp(W / 2, H * 0.45), 'TILT!', { color: '#f87171', size: 44, life: 1.2 }); this.tilted = 2; this.nudges = 0; return; }
    for (const b of this.balls) if (b.inPlay) { b.vy -= 160; b.vx += this.s.rng.range(-60, 60); }
    s.fx.shake(4, 0.15);
  }

  // ── Update ─────────────────────────────────────────────────
  idle(dt) { this.t += dt; this.animate(dt); }
  animate(dt) {
    for (let i = 0; i < 3; i++) this.bumperFlash[i] = Math.max(0, this.bumperFlash[i] - dt * 5);
    // the UFO patrols; one bumper roams from level 8
    const u = this.ufo;
    if (u) {
      u.x += u.dir * u.speed * dt; if (u.x > 330) { u.x = 330; u.dir = -1; } if (u.x < 110) { u.x = 110; u.dir = 1; }
      u.flash = Math.max(0, u.flash - dt * 3); u.cool = Math.max(0, u.cool - dt);
    }
    if (this.roam && this.bumpers) this.bumpers[2].x = this.bumpers[2].x0 + Math.sin(this.t * 1.3) * 48;
    this.spinA += this.spin * dt; this.spin *= Math.pow(0.2, dt);
    for (let i = 0; i < 2; i++) this.slingFlash[i] = Math.max(0, this.slingFlash[i] - dt * 6);
    if (this.nudgeT > 0) { this.nudgeT -= dt; if (this.nudgeT <= 0) this.nudges = 0; }
    if (this.tilted > 0) this.tilted -= dt;
  }

  update(dt) {
    const s = this.s;
    this.t += dt;
    this.tickLater(dt);
    this.animate(dt);

    // Plunger
    const pb = this.plungerBall;
    if (pb) {
      const held = s.input.isDown('action') || s.input.isDown('down') || s.input.pointer.down;
      if (held) {
        if (!this.charging) s.sound.tone({ freq: 90, to: 260, dur: 0.9, type: 'sawtooth', vol: 0.035 });
        this.charging = true; this.charge = Math.min(1, this.charge + dt * 1.1);
      } else if (this.charging) {
        this.launchBall(pb, this.charge);
      }
    }

    // mission clock (only while a ball is in play)
    if (this.mTimeMax && !this.plungerBall && this.balls.some((b) => b.inPlay)) {
      this.mTime -= dt;
      if (this.mTime <= 10 && Math.ceil(this.mTime) !== Math.ceil(this.mTime + dt)) s.sound.play('tick');
      if (this.mTime <= 0) {
        this.mTime = 0;
        s.fx.text(...this.sp(W / 2, H * 0.45), 'TIME UP!', { color: '#f87171', size: 40, life: 1.3 });
        this.knocker(); s.hurt();
        return;
      }
    }
    // ── Chaos events ──
    if (!this.bonus && !this.plungerBall) {
      if (this.chaos) {
        this.chaos.t -= dt;
        if (this.chaos.kind === 'quake' && Math.random() < dt * 6) s.fx.shake(3, 0.1);
        if (this.chaos.t <= 0) this.endChaos();
      } else if ((this.chaosT -= dt) <= 0) this.startChaos();
    }
    if (this.magnet) { this.magnet.t -= dt; if (this.magnet.t <= 0) this.magnet = null; }
    if (this.portalCool > 0) this.portalCool -= dt;
    for (const d of this.doors) if (d.open > 0) d.open -= dt;

    // black holes open up from level 6
    if (this.holes && !this.plungerBall) {
      if (this.hole) { this.hole.t -= dt; if (this.hole.t <= 0) this.hole = null; }
      else if ((this.holeT -= dt) <= 0) {
        this.holeT = Math.max(14, 22 - this.level * 0.4);
        this.hole = { x: s.rng.range(110, 330), y: s.rng.range(380, 500), t: 4 };
        s.sound.tone({ freq: 300, to: 60, dur: 0.6, type: 'sawtooth', vol: 0.06 });
      }
    }

    // Flippers
    for (const f of this.flippers) {
      const up = this.tilted > 0 ? false : this.flipperDown(f);
      const target = up ? -0.45 : 0.5;
      if (up && !f.wasUp) { s.sound.noise({ dur: 0.05, vol: 0.12, freq: 2500, type: 'highpass' }); s.sound.tone({ freq: 90, to: 60, dur: 0.06, type: 'square', vol: 0.05 }); }
      if (up && !f.wasUp && !this.bonus) this.laneChange(f.side);
      f.wasUp = up;
      f.target = target;
    }

    // Physics in small sub-steps
    const N = 8, h = dt / N;
    for (let k = 0; k < N; k++) {
      for (const f of this.flippers) {
        f.prev = this.tip(f);
        const sp = f.target < f.a ? 26 : 14;
        f.a += clamp(f.target - f.a, -sp * h, sp * h);
      }
      for (const b of this.balls) if (b.inPlay) this.stepBall(b, h);
      this.ballPairs();
    }

    // Trap-door balls come back out
    for (const b of this.balls.slice()) if (b.limbo && (b.limbo.t -= dt) <= 0) this.fromLimbo(b);

    // Drains and stuck balls
    for (const b of this.balls) {
      if (!b.inPlay) continue;
      if (b.y > H + 30) { b.inPlay = false; b.drained = true; }
      const sp = Math.hypot(b.vx, b.vy);
      b.stuck = sp < 12 && !b.held && !this.flippers.some((f) => f.wasUp) ? b.stuck + dt : 0;
      if (b.stuck > 3) { b.vy = -250; b.vx = this.s.rng.range(-150, 150); b.stuck = 0; }
      if (b.held) {
        b.held -= dt; b.x = SAUCER.x; b.y = SAUCER.y; b.vx = b.vy = 0;
        if (b.held <= 0) { b.held = 0; b.vx = 330; b.vy = 200; s.sound.noise({ dur: 0.15, vol: 0.2, freq: 400, to: 80 }); s.sound.tone({ freq: 70, dur: 0.12, type: 'square', vol: 0.1 }); }
      }
      if (!this.gateOpen || b.x > 424) continue;
      if (b.y < 400) this.gateOpen = false;        // ball is in the playfield: close the lane
    }
    const drained = this.balls.filter((b) => b.drained);
    if (drained.length) {
      this.balls = this.balls.filter((b) => !b.drained);
      for (const b of drained) {
        if (this.bonus || this.t < b.saveUntil || (this.multiball && this.balls.some((o) => o.inPlay))) {
          if (!this.bonus && this.multiball && this.t >= b.saveUntil) continue;          // multiball: a lost ball is just gone
          // ball save: straight back into play
          s.fx.text(...this.sp(W / 2, H * 0.55), 'BALL SAVED!', { color: '#4ade80', size: 26 });
          s.sound.play('powerup');
          // With another ball still in the playfield the lane gate shuts at once, so a ball sent up
          // the lane would bounce off it and drain again (29 Oct 2026 review): eject it from the
          // saucer instead, as multiball does. On its own it goes back up the lane as before.
          const others = this.balls.some((o) => o.inPlay);
          const nb = others ? this.addBall(SAUCER.x + 40, SAUCER.y - 30, 230, -380) : this.addBall(LANE_X, 560, 0, 0);
          if (!others) this.launchBall(nb, 0.85);
          nb.saveUntil = 0;                                   // one save per ball
        }
      }
      if (this.multiball && this.balls.filter((b) => b.inPlay).length <= 1) { this.multiball = false; s.fx.text(...this.sp(W / 2, H * 0.5), 'MULTIBALL OVER', { color: '#94a3b8', size: 20 }); }
      if (!this.balls.some((b) => b.inPlay || b.limbo) && !this.plungerBall) {
        // last ball gone
        [392, 330, 262, 196].forEach((f, i) => s.sound.tone({ freq: f, dur: 0.25, type: 'triangle', vol: 0.09, delay: i * 0.16 }));
        s.fx.text(...this.sp(W / 2, H * 0.5), 'DRAIN', { color: '#f87171', size: 36, life: 1.1 });
        s.hurt();
        return;
      }
    }
  }

  launchBall(b, power) {
    const s = this.s;
    b.inPlay = true; b.x = LANE_X; b.vx = 0;
    b.vy = -(900 + power * 700);
    b.saveUntil = this.t + this.saveTime;
    if (b === this.plungerBall) this.plungerBall = null;
    this.charging = false; this.charge = 0; this.gateOpen = true;
    s.sound.noise({ dur: 0.12, vol: 0.18, freq: 800, to: 150 });
    s.sound.tone({ freq: 140, to: 60, dur: 0.1, type: 'square', vol: 0.08 });
    if (power > 0.97 && !this.bonus) { s.fx.text(...this.sp(LANE_X - 30, 560), 'SKILL SHOT!', { color: '#fde047', size: 16 }); this.score(2000, LANE_X - 30, 540, 1000); s.unlock('skill'); }
  }

  tip(f) { return [f.px + f.side * Math.cos(f.a) * this.flen, f.py + Math.sin(f.a) * this.flen]; }

  stepBall(b, h) {
    if (b.held) return;
    b.vy += this.grav * h;
    b.vx += this.gx * h;                                               // 🌋 earthquake tilts the table
    const py = b.y;
    b.x += b.vx * h; b.y += b.vy * h;
    // black hole: pulls the ball in… and swallows it
    if (this.hole) {
      const dx = this.hole.x - b.x, dy = this.hole.y - b.y, d = Math.hypot(dx, dy);
      const grow = Math.min(1, (4 - this.hole.t) * 2);          // it takes half a second to open fully
      if (d < 90 * grow) { const f = 800 * (1 - d / 90); b.vx += dx / d * f * h; b.vy += dy / d * f * h; }
      if (d < 12 * grow && b.inPlay) {
        b.inPlay = false; b.drained = true;
        this.s.sound.tone({ freq: 600, to: 40, dur: 0.5, type: 'sine', vol: 0.12 });
        this.s.fx.burst(...this.sp(this.hole.x, this.hole.y), { colors: ['#a855f7', '#000', '#fff'], count: 24, speed: 140, life: 0.5 });
        this.hole = null;
        return;
      }
    }
    // orbit diverter: a ball coming DOWN the far-left lane is kicked back into the table
    if (b.vy > 0 && b.x < 64 && py < 300 && b.y >= 300) {
      b.vx = 330; b.vy = Math.min(b.vy * 0.3, 200);                // lob it back towards the middle of the table
      this.divFlash = 1;
      this.s.sound.tone({ freq: 420, to: 200, dur: 0.05, type: 'square', vol: 0.05 });
    }
    // hidden trap doors
    for (const d of this.doors) {
      if (d.open > 0 || Math.hypot(b.x - d.x, b.y - d.y) > 12 || Math.hypot(b.vx, b.vy) > 900) continue;   // only a rolling ball drops in
      this.trapDoor(b, d);
      return;
    }
    // teleport portals
    if (this.portals && this.portalCool <= 0) {
      PORTALS.forEach((p, i) => {
        if (this.portalCool > 0 || Math.hypot(b.x - p.x, b.y - p.y) > 13) return;
        const o = PORTALS[1 - i], sp = Math.hypot(b.vx, b.vy) || 1;
        b.x = o.x + b.vx / sp * 20; b.y = o.y + b.vy / sp * 20;
        this.portalCool = 0.7;
        this.s.sound.tone({ freq: 300, to: 1200, dur: 0.15, type: 'sine', vol: 0.08 });
        this.s.fx.ring(...this.sp(p.x, p.y), { color: p.col, radius: 30 }); this.s.fx.ring(...this.sp(o.x, o.y), { color: o.col, radius: 30 });
        this.score(250, o.x, o.y - 20, 100);
      });
    }
    // 🧲 magnet: grabs the ball, then flings it somewhere random
    if (this.magnet) {
      const m = this.magnet, dx = m.x - b.x, dy = m.y - b.y, d = Math.hypot(dx, dy);
      if (!m.caught && d < 100 && d > 0) { const f = 1600 * (1 - d / 100); b.vx += dx / d * f * h; b.vy += dy / d * f * h; }
      if (!m.caught && d < 10) { m.caught = b; m.hold = 0.6; }
      if (m.caught === b) {
        b.x = m.x; b.y = m.y; b.vx = b.vy = 0;
        if ((m.hold -= h) <= 0) {
          const a = -Math.PI / 2 + this.s.rng.range(-1.3, 1.3), v = this.s.rng.range(900, 1400);
          b.vx = Math.cos(a) * v; b.vy = Math.sin(a) * v;
          this.s.sound.tone({ freq: 200, to: 900, dur: 0.12, type: 'sawtooth', vol: 0.07 });
          this.magnet = null;
        }
        return;
      }
    }
    // spinner in the left lane
    if (b.x > SPINNER.x1 && b.x < SPINNER.x2 && (py - SPINNER.y) * (b.y - SPINNER.y) < 0) {
      const n = 1 + Math.round(Math.abs(b.vy) / 90);
      this.spin += n * 10;
      this.score(20 * n, 70, SPINNER.y - 10, 10);
      this.progress('spinner', n);
    }
    // centre post (early levels) nudges balls away from the middle drain
    if (this.post) {
      const dx = b.x - POST.x, dy = b.y - POST.y, d = Math.hypot(dx, dy);
      if (d < POST.r + R && d > 0) {
        const nx = dx / d || this.s.rng.range(-0.5, 0.5), ny = dy / d;
        b.x = POST.x + nx * (POST.r + R); b.y = POST.y + ny * (POST.r + R);
        const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.4 * vn * nx; b.vy -= 1.4 * vn * ny; }
        b.vx += (b.x < POST.x ? -60 : 60);
      }
    }
    // kickback in the left outlane
    if (this.kickback && b.x < 60 && b.y > 600 && b.vy > 0) {
      b.vy = -1250; b.vx = 30; this.kickback = false;
      this.knocker(); this.s.fx.text(...this.sp(90, 590), 'KICKBACK!', { color: '#4ade80', size: 18 });
    }
    for (const w of this.pinchWalls) this.hitSeg(b, w[0], w[1], w[2], w[3], w[4]);
    // UFO
    const u = this.ufo;
    if (u) {
      const dx = b.x - u.x, dy = b.y - UFO_Y, d = Math.hypot(dx, dy * 1.6);
      if (d < 28 + R && d > 0) {
        const nx = dx / Math.hypot(dx, dy), ny = dy / Math.hypot(dx, dy);
        b.x = u.x + nx * (28 + R); b.y = UFO_Y + ny * (16 + R);
        const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny; }
        if (u.cool <= 0) this.ufoHit(u);
      }
    }
    this.capSpeed(b);

    for (const w of WALLS) this.hitSeg(b, w[0], w[1], w[2], w[3], w[4]);
    if (!this.gateOpen) this.hitSeg(b, ...GATE, 0.3);

    // slingshots
    SLINGS.forEach((sl, i) => {
      const hit = this.hitSeg(b, sl.a[0], sl.a[1], sl.c[0], sl.c[1], 0.3);
      if (hit && hit.speed > 70) {
        const nx = hit.nx, ny = hit.ny;
        b.vx += nx * this.slingKick; b.vy += ny * this.slingKick;
        this.slingFlash[i] = 1;
        this.s.sound.noise({ dur: 0.06, vol: 0.12, freq: 1800, type: 'highpass' });
        this.s.sound.tone({ freq: 320, to: 120, dur: 0.06, type: 'square', vol: 0.06 });
        this.score(10, b.x, b.y - 16);
      }
    });

    // bumpers
    this.bumpers.forEach((bu, i) => {
      const dx = b.x - bu.x, dy = b.y - bu.y, d = Math.hypot(dx, dy);
      if (d < bu.r + R && d > 0) {
        const nx = dx / d, ny = dy / d;
        b.x = bu.x + nx * (bu.r + R); b.y = bu.y + ny * (bu.r + R);
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; }
        const kick = 560 + this.level * 8;
        b.vx += nx * kick * 0.6; b.vy += ny * kick * 0.6;
        const s2 = Math.hypot(b.vx, b.vy); if (s2 < kick) { b.vx *= kick / s2; b.vy *= kick / s2; }
        // a kick straight DOWN the middle is unplayable: soften it and send it off to one side
        if (b.vy > 700) { b.vy = 700; b.vx += (b.x < 220 ? -1 : 1) * 260; }
        if (this.bumperFlash[i] < 0.6) this.bumperHit(i, bu);
        this.bumperFlash[i] = 1;
      }
    });

    // drop targets (vertical bank on the right)
    TARGETS.forEach((tg, i) => {
      if (this.targetsDown[i]) return;
      const hit = this.hitSeg(b, tg.x - 4, tg.y, tg.x - 4, tg.y + tg.h, 0.35);
      if (hit && hit.speed > 40) this.targetHit(i, tg);
    });
    // target backing wall once a target is down
    this.hitSeg(b, 418, 294, 418, 440, 0.3);

    // saucer
    const sdx = b.x - SAUCER.x, sdy = b.y - SAUCER.y;
    if (!b.held && !b.saucerCool && Math.hypot(sdx, sdy) < 11 && Math.hypot(b.vx, b.vy) < 1100) this.saucerHit(b);
    if (b.saucerCool) b.saucerCool = Math.max(0, b.saucerCool - h);

    // flippers
    for (const f of this.flippers) this.hitFlipper(b, f, h);

    // top lanes (rollovers)
    if (b.vy > 0 && b.y > 128 && b.y < 140) {
      LANES.forEach((lx, i) => { if (Math.abs(b.x - lx) < 18 && !b.laneCool) { b.laneCool = 0.4; this.laneHit(i); } });
    }
    if (b.laneCool) b.laneCool = Math.max(0, b.laneCool - h);
  }

  /** Circle vs segment. Returns contact info when the ball is pushed out. */
  hitSeg(b, x1, y1, x2, y2, e) {
    const vx = x2 - x1, vy = y2 - y1, len2 = vx * vx + vy * vy;
    let t = ((b.x - x1) * vx + (b.y - y1) * vy) / len2; t = clamp(t, 0, 1);
    const cx = x1 + vx * t, cy = y1 + vy * t;
    const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
    if (d >= R || d === 0) return null;
    const nx = dx / d, ny = dy / d;
    b.x = cx + nx * R; b.y = cy + ny * R;
    const vn = b.vx * nx + b.vy * ny;
    if (vn >= 0) return { nx, ny, speed: 0 };
    b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
    // a little friction along the wall
    b.vx *= 0.995; b.vy *= 0.995;
    return { nx, ny, speed: -vn };
  }

  hitFlipper(b, f, h) {
    const [tx, ty] = this.tip(f);
    const vx = tx - f.px, vy = ty - f.py, len2 = vx * vx + vy * vy;
    let t = ((b.x - f.px) * vx + (b.y - f.py) * vy) / len2; t = clamp(t, 0, 1);
    const rad = 8 - 3 * t;                          // flipper tapers towards the tip
    const cx = f.px + vx * t, cy = f.py + vy * t;
    const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
    if (d >= R + rad || d === 0) return;
    const nx = dx / d, ny = dy / d;
    b.x = cx + nx * (R + rad); b.y = cy + ny * (R + rad);
    // flipper surface velocity at the contact point
    const [px, py] = f.prev || [tx, ty];
    const svx = ((tx - px) / h) * t, svy = ((ty - py) / h) * t;
    const rvx = b.vx - svx, rvy = b.vy - svy;
    const vn = rvx * nx + rvy * ny;
    if (vn < 0) {
      const e = 0.35;
      b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
      if (-vn > 500) this.s.sound.tone({ freq: 160, to: 80, dur: 0.05, type: 'square', vol: 0.04 });
    }
  }

  ballPairs() {
    const bs = this.balls.filter((b) => b.inPlay && !b.held);
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], c = bs[j], dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy);
      if (d < 2 * R && d > 0) {
        const nx = dx / d, ny = dy / d, o = (2 * R - d) / 2;
        a.x -= nx * o; a.y -= ny * o; c.x += nx * o; c.y += ny * o;
        const rv = (c.vx - a.vx) * nx + (c.vy - a.vy) * ny;
        if (rv < 0) { a.vx += rv * nx; a.vy += rv * ny; c.vx -= rv * nx; c.vy -= rv * ny; }
        // (7 Dec 2026: the push apart could shove a ball into a pop bumper, and two balls at the cap
        // meeting at an angle came out at up to 3250 px/s; see test.mjs)
        for (const b of [a, c]) { this.outOfBumpers(b); this.capSpeed(b); }
      }
    }
  }

  /** Keep a ball under the speed cap. */
  capSpeed(b) { const sp = Math.hypot(b.vx, b.vy); if (sp > MAX_SPEED) { b.vx *= MAX_SPEED / sp; b.vy *= MAX_SPEED / sp; } }

  /** A ball pushed into a pop bumper (by another ball) is set back against its edge. */
  outOfBumpers(b) {
    for (const bu of this.bumpers) {
      const dx = b.x - bu.x, dy = b.y - bu.y, d = Math.hypot(dx, dy);
      if (d < bu.r + R && d > 0) { b.x = bu.x + dx / d * (bu.r + R); b.y = bu.y + dy / d * (bu.r + R); }
    }
  }

  // ── Scoring & sounds (electro-mechanical style) ───────────
  chime(value) {
    const s = this.s;
    // three chime bells like an old EM machine: 10s, 100s, 1000s
    const f = value >= 1000 ? 784 : value >= 100 ? 1046 : 1568;
    s.sound.tone({ freq: f, dur: 0.7, type: 'sine', vol: 0.09 });
    s.sound.tone({ freq: f * 2.01, dur: 0.25, type: 'sine', vol: 0.025 });
  }
  score(base, x, y, chimeVal = base, chain = false) {
    const s = this.s, pts = Math.round(base * (1 + (this.level - 1) * 0.15) * (this.bonus ? 2 : 1));
    s.award(pts, ...this.sp(x, y), { chain, color: '#fde047', size: pts >= 1000 ? 20 : 14 });
    this.chime(chimeVal);
  }
  knocker() {
    const s = this.s;
    s.sound.noise({ dur: 0.25, vol: 0.35, freq: 300, to: 40 });
    s.sound.tone({ freq: 55, dur: 0.25, type: 'square', vol: 0.15 });
  }

  bumperHit(i, bu) {
    const s = this.s;
    s.sound.tone({ freq: 220, to: 90, dur: 0.09, type: 'square', vol: 0.09 });
    s.sound.noise({ dur: 0.08, vol: 0.15, freq: 1200, to: 200 });
    s.fx.burst(...this.sp(bu.x, bu.y), { colors: ['#f472b6', '#fde047', '#fff'], count: 10, speed: 180, life: 0.35 });
    this.score(100, bu.x, bu.y - 30, 100, true);
    this.progress('bumpers', 1);
  }

  targetHit(i, tg) {
    const s = this.s;
    this.targetsDown[i] = true;
    s.sound.tone({ freq: 130, to: 60, dur: 0.08, type: 'square', vol: 0.1 });
    s.sound.noise({ dur: 0.07, vol: 0.12, freq: 700 });
    s.fx.burst(...this.sp(tg.x, tg.y + 11), { colors: ['#22d3ee', '#fff'], count: 10, speed: 140, life: 0.35 });
    this.score(500, tg.x - 30, tg.y, 100, true);
    if (this.targetsDown.every(Boolean)) {
      this.score(5000, 330, 360, 1000);
      s.fx.text(...this.sp(330, 330), 'BANK DOWN!', { color: '#22d3ee', size: 22 }); s.unlock('bank');
      this.knocker();
      this.progress('targets', 1);
      this.later(0.8, () => { this.targetsDown = [false, false, false, false, false]; this.s.sound.tone({ freq: 400, to: 800, dur: 0.2, type: 'triangle', vol: 0.05 }); });
    }
  }

  laneHit(i) {
    const s = this.s;
    s.sound.tone({ freq: 2093, dur: 0.12, type: 'triangle', vol: 0.07 });
    if (this.lanesLit[i]) { this.score(100, LANES[i], 170, 100); return; }
    this.lanesLit[i] = true;
    this.score(500, LANES[i], 170, 100, true);
    if (this.lanesLit.every(Boolean)) {
      this.score(5000, 220, 200, 1000);
      s.fx.text(...this.sp(220, 190), 'N·E·O·N!', { color: '#f472b6', size: 26 }); s.unlock('neon');
      this.knocker();
      this.progress('lanes', 1);
      this.later(0.8, () => { this.lanesLit = [false, false, false, false]; });
    }
  }
  // flippers also rotate the lit lanes (classic "lane change")
  laneChange(dir) { const l = this.lanesLit; this.lanesLit = dir > 0 ? [l[3], l[0], l[1], l[2]] : [l[1], l[2], l[3], l[0]]; }

  saucerHit(b) {
    const s = this.s;
    b.held = 1.1; b.saucerCool = 1.8;
    s.sound.noise({ dur: 0.1, vol: 0.2, freq: 500, to: 80 });
    this.score(3000, SAUCER.x + 30, SAUCER.y - 20, 1000, true);
    s.fx.ring(...this.sp(SAUCER.x, SAUCER.y), { color: '#fde047', radius: 40 });
    if (!this.bonus && !this.multiball) {
      this.locks++;
      if (this.level <= 6) this.kickback = true;                // saucer relights the kickback early on
      if (this.locks >= 2) this.startMultiball();
      else s.fx.text(...this.sp(SAUCER.x + 50, SAUCER.y + 20), 'BALL LOCKED 1/2', { color: '#a5f3fc', size: 16 });
    }
    this.progress('saucer', 1);
    if (this.bonus) { this.frenzyJackpots++; if (this.frenzyJackpots >= 3) s.unlock('frenzy'); }
  }

  startChaos() {
    const s = this.s, L = this.level;
    const pool = Object.keys(CHAOS).filter((k) => L >= CHAOS[k].from);
    this.chaosT = Math.max(9, 14 - L * 0.3) + s.rng.range(0, 3);
    if (!pool.length) return;
    const kind = s.rng.pick(pool), c = CHAOS[kind];
    this.chaos = { kind, t: c.dur, max: c.dur };
    s.fx.text(...this.sp(W / 2, H * 0.4), c.label, { color: c.col, size: 26, life: 1.4 });
    s.sound.tone({ freq: 660, to: 330, dur: 0.15, type: 'square', vol: 0.06 }); s.sound.tone({ freq: 660, to: 330, dur: 0.15, type: 'square', vol: 0.06, delay: 0.2 });
    if (kind === 'quake') { this.gx = (s.rng.chance(0.5) ? -1 : 1) * (320 + L * 12); s.sound.play('boom'); }
    if (kind === 'glitch') this.deadFlipper = s.rng.int(0, 1);
    // (clear of the pop bumpers: from y 360 it could hold the ball inside the middle one, 7 Dec 2026)
    if (kind === 'magnet') { this.magnet = { x: s.rng.range(120, 320), y: s.rng.range(MAGNET_TOP, 480), t: c.dur }; this.chaos.t = c.dur; }
  }
  endChaos() { this.chaos = null; this.gx = 0; this.deadFlipper = -1; }

  trapDoor(b, d) {
    const s = this.s, L = this.level;
    d.found = true; d.open = 2.5;
    b.inPlay = false;                                                       // the ball drops into the secret passage…
    b.limbo = { t: 0.9, bad: s.rng.chance(Math.min(0.45, 0.1 + L * 0.03)) };
    s.sound.tone({ freq: 500, to: 60, dur: 0.4, type: 'triangle', vol: 0.1 });
    s.fx.text(...this.sp(d.x, d.y - 20), '🚪 TRAP DOOR!', { color: '#fbbf24', size: 18 });
  }

  /** A ball that fell through a trap door comes back out after a moment. */
  fromLimbo(b) {
    const s = this.s;
    {
      if (b.limbo.bad) {
        // …and comes out of the chute down an inlane, onto a flipper: a scare you can still save.
        // (It used to drop out under the flippers heading for the drain, an unavoidable lost life
        // up to 45% of the time on the later levels; found by the benchmark, 30 Oct 2026.)
        const left = s.rng.chance(0.5);
        const nb = this.addBall(left ? 79 : 361, 480, 0, 120); nb.saveUntil = 0;
        s.fx.text(...this.sp(W / 2, H * 0.55), 'DOWN THE CHUTE!', { color: '#f87171', size: 24 });
      } else {
        // …and gets shot out at the top of the table
        const nb = this.addBall(220, 110, s.rng.range(-250, 250), 250); nb.saveUntil = 0;
        this.score(1500, 220, 140, 1000, true);
        s.fx.text(...this.sp(W / 2, 160), 'SECRET PASSAGE!', { color: '#4ade80', size: 22 }); s.unlock('secret');
      }
      this.balls = this.balls.filter((x) => x !== b);
    }
  }

  startMultiball() {
    const s = this.s;
    this.locks = 0; this.multiball = true;
    s.fx.text(...this.sp(W / 2, H * 0.42), 'MULTIBALL!', { color: '#f472b6', size: 40, life: 1.6 });
    s.fx.flash('#f472b6', 0.25); this.knocker(); s.sound.play('bonus'); s.unlock('multiball');
    // Eject extra balls from the saucer (inside the table) rather than the shooter lane —
    // launching from the lane can trap them behind the gate when the main ball is already in play.
    for (let i = 0; i < 2; i++) {
      this.later(0.3 + i * 0.6, () => {
        const nb = this.addBall(SAUCER.x + 40, SAUCER.y - 30, 200 + i * 80, -400 - i * 60);
        nb.saveUntil = this.t + 3;
        s.sound.noise({ dur: 0.12, vol: 0.18, freq: 800, to: 150 });
      });
    }
  }

  ufoHit(u) {
    const s = this.s;
    u.cool = 0.35; u.flash = 1;
    s.sound.tone({ freq: 880, to: 220, dur: 0.18, type: 'square', vol: 0.07 });
    s.sound.tone({ freq: 1320, to: 660, dur: 0.12, type: 'sine', vol: 0.05, delay: 0.05 });
    s.fx.burst(...this.sp(u.x, UFO_Y), { colors: ['#4ade80', '#a5f3fc', '#fff'], count: 12, speed: 170, life: 0.4 });
    if (this.multiball || this.bonus) {
      this.score(5000, u.x, UFO_Y - 30, 1000, true);
      s.fx.text(...this.sp(u.x, UFO_Y - 50), 'JACKPOT!', { color: '#fde047', size: 24 }); s.unlock('jackpot');
    } else this.score(750, u.x, UFO_Y - 26, 100, true);
    this.progress('ufo', 1);
  }

  progress(id, n) {
    const s = this.s;
    if (this.bonus) return;
    const m = this.missions.find((x) => x.id === id);
    if (!m || m.have >= m.need) return;
    m.have = Math.min(m.need, m.have + n);
    if (m.have >= m.need) {
      s.fx.text(...this.sp(W / 2, H * 0.36), `${MISSIONS[id].label} ✔`, { color: '#4ade80', size: 22, life: 1.4 });
      s.sound.play('levelup');
    }
    if (this.missions.every((x) => x.have >= x.need)) {
      this.knocker();
      this.score(10000, W / 2, H * 0.3, 1000);
      s.fx.text(...this.sp(W / 2, H * 0.25), 'MISSION COMPLETE!', { color: '#fde047', size: 32, life: 1.8 });
      if (s.lives === 3 && this.level >= 3) s.unlock('allballs');
      this.balls = [];
      this.plungerBall = null;
      s.completeLevel();
    }
  }

  // Delayed actions run on the game clock (ticked in update), so they pause with the game. They
  // used setTimeout and were silently dropped if the ball drained, the game paused or the tab lost
  // focus at the wrong moment, leaving a target bank or N·E·O·N stuck lit and its mission
  // impossible for the rest of the level (29 Oct 2026 review).
  later(t, fn) { (this.timers ??= []).push({ t, fn }); }
  clearLater() { this.timers = []; }
  tickLater(dt) {
    if (!this.timers?.length) return;
    for (const x of this.timers) x.t -= dt;
    const due = this.timers.filter((x) => x.t <= 0);
    this.timers = this.timers.filter((x) => x.t > 0);
    for (const x of due) x.fn();
  }

  onLifeLost() {
    this.clearLater(); this.balls = []; this.multiball = false; this.hole = null; this.endChaos(); this.magnet = null;
    // a completed bank or N·E·O·N whose reset was pending resets now (it could never re-arm otherwise)
    if (this.targetsDown.every(Boolean)) this.targetsDown = [false, false, false, false, false];
    if (this.lanesLit.every(Boolean)) this.lanesLit = [false, false, false, false];
    if (this.mTime <= 0) this.mTime = Math.min(this.mTimeMax, 60);
    this.newBall();
  }
  onLevelClear() {}

  // ── Draw (3D) ─────────────────────────────────────────────
  //  Table (x, y) + height → cam.at() → screen. Painted things go flat on the
  //  table (plane()), standing things are lit meshes drawn far → near.
  /** Run fn() with the canvas mapped onto the table at (x, y), h above it: draw in table units around (0, 0). */
  plane(ctx, x, y, h, fn) {
    const c = this.cam, o = c.at(x, y, h), a = c.at(x + 1, y, h), b = c.at(x, y + 1, h);
    ctx.save(); ctx.transform(a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1], o[0], o[1]); fn(); ctx.restore();
  }
  /** table point → screen point (for score pop-ups and particles), at ball-centre height */
  sp(x, y, h = R) { const q = this.cam.at(x, y, h); return [q[0], q[1]]; }

  /**
   * The camera never moves, so the scenery that never changes (backdrop, table art, walls) is drawn
   * once into an off-screen layer at full screen resolution and reused every frame.
   */
  layer(ctx, key, paint) {
    this.layers ??= new Map();
    const cw = ctx.canvas.width, ch = ctx.canvas.height, k = `${key}|${cw}x${ch}`;
    if (!this.layers.has(k)) {
      if (this.layers.size > 12) this.layers.clear();
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      const c2 = cv.getContext('2d'); c2.scale(cw / W, ch / H); paint(c2);
      this.layers.set(k, cv);
    }
    ctx.drawImage(this.layers.get(k), 0, 0, W, H);
  }

  render(ctx) {
    const s = this.s, t = this.t, cam = this.cam, lo = s.lowDetail;
    const pull = this.charging ? this.charge * 40 : 0;
    this.layer(ctx, `base|${this.bonus}|${lo}`, (c) => this.paintBase(c, lo));
    this.paintTable(ctx, lo, pull);
    this.drawMissionMarks(ctx);
    this.layer(ctx, `walls|${lo}|${this.pinchWalls.map((w) => w[0]).join(',')}`, (c) => this.drawWalls(c, lo));
    this.drawWallLights(ctx, lo);
    this.drawStanding(ctx, lo, pull);
    this.drawHud(ctx);
  }

  /** Backdrop, table top and the painted art — the parts that never change. */
  paintBase(ctx, lo) {
    const t = 0, cam = this.cam;
    // cabinet backdrop: dark, with the glow of the backbox above the table
    ctx.fillStyle = '#05030f'; ctx.fillRect(0, 0, W, H);
    const bg = ctx.createRadialGradient(W / 2, 40, 10, W / 2, 40, 320);
    bg.addColorStop(0, this.bonus ? 'rgba(232,121,249,.35)' : 'rgba(99,102,241,.32)'); bg.addColorStop(1, 'rgba(5,3,15,0)');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // ── the playfield, painted flat on the tilted table
    const shell = [[20, 760], [20, 232], ...arc, [460, 760]].map(([x, y]) => cam.at(x, y));
    ctx.save();
    ctx.beginPath(); shell.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    const pg = ctx.createLinearGradient(0, shell[1][1] - 120, 0, H);
    pg.addColorStop(0, this.bonus ? '#4a0d48' : '#0e2160'); pg.addColorStop(1, this.bonus ? '#1e0b3a' : '#120828');
    ctx.fillStyle = pg; ctx.fill();
    ctx.clip();
    if (!lo) for (let i = 0; i < 30; i++) {
      const [x, y, k] = cam.at((i * 97) % 400 + 30, (i * 61) % 560 + 90);
      ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.15 * Math.sin(t * 2 + i)})`; ctx.fillRect(x, y, 2 * k, 2 * k);
    }
    this.plane(ctx, 220, 495, 0, () => {
      ctx.globalAlpha = 0.16; ctx.font = '900 54px system-ui'; ctx.textAlign = 'center';
      ctx.fillStyle = '#f472b6'; ctx.fillText('PINBALL', 0, -25); ctx.fillStyle = '#22d3ee'; ctx.fillText('BLAST', 0, 25);
      ctx.font = '900 22px system-ui'; ctx.fillStyle = '#fde047'; ctx.fillText('3D', 0, 52);
    });
    // shooter lane floor
    const ln = [[425, 262], [459, 262], [459, 760], [425, 760]].map(([x, y]) => cam.at(x, y));
    ctx.fillStyle = '#080c24'; ctx.beginPath(); ln.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.fill();
    ctx.restore();
  }

  /** Everything painted flat on the table that changes: lights, holes, portals, doors, shadows. */
  paintTable(ctx, lo, pull) {
    const t = this.t, cam = this.cam;
    for (let i = 0; i < 5; i++) {                                       // chasing arrow inserts
      const on = (Math.floor(t * 6) + i) % 5 === 0;
      this.plane(ctx, 220, 560 - i * 22, 0, () => {
        ctx.fillStyle = on ? '#fde047' : 'rgba(253,224,71,.18)';
        if (on && !lo) { ctx.shadowColor = '#fde047'; ctx.shadowBlur = 12; }
        ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(10, 4); ctx.lineTo(-10, 4); ctx.closePath(); ctx.fill();
      });
    }
    // N·E·O·N rollover lights
    'NEON'.split('').forEach((ch, i) => this.plane(ctx, LANES[i], 172, 0, () => {
      const lit = this.lanesLit[i];
      ctx.fillStyle = lit ? '#f472b6' : 'rgba(244,114,182,.18)';
      if (lit && !lo) { ctx.shadowColor = '#f472b6'; ctx.shadowBlur = 16; }
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill(); ctx.shadowBlur = 0;
      ctx.fillStyle = lit ? '#fff' : 'rgba(255,255,255,.5)'; ctx.font = '900 12px system-ui'; ctx.textAlign = 'center'; ctx.fillText(ch, 0, 4);
    }));
    // kickback light
    if (this.kickback || (!this.bonus && this.level <= 3)) this.plane(ctx, 40, 630, 0, () => {
      ctx.fillStyle = this.kickback ? `rgba(74,222,128,${0.6 + 0.4 * Math.sin(t * 6)})` : 'rgba(74,222,128,.15)';
      ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(10, -6); ctx.lineTo(-10, -6); ctx.closePath(); ctx.fill();
    });
    // saucer: a hole in the table
    this.plane(ctx, SAUCER.x, SAUCER.y, 0, () => {
      // pit gradient built once; the pulsing ring stays live (it's just a stroke)
      if (!this._saucerGrad) {
        this._saucerGrad = ctx.createRadialGradient(0, -4, 1, 0, 0, SAUCER.r);
        this._saucerGrad.addColorStop(0, '#000'); this._saucerGrad.addColorStop(1, '#1e1b4b');
      }
      // the glow goes under the pit (a halo round the hole, not a fill over it), and not on LOW
      if (!lo) {
        const gs = this.s.glowSprite('rgba(253,224,71,.6)');
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5); ctx.drawImage(gs, -SAUCER.r * 1.6, -SAUCER.r * 1.6, SAUCER.r * 3.2, SAUCER.r * 3.2); ctx.globalAlpha = 1;
      }
      ctx.fillStyle = this._saucerGrad; ctx.beginPath(); ctx.arc(0, 0, SAUCER.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(253,224,71,${0.5 + 0.5 * Math.sin(t * 5)})`; ctx.lineWidth = 3; ctx.stroke();
    });
    // black hole
    if (this.hole) {
      const hl = this.hole, k = Math.min(1, (4 - hl.t) * 2, hl.t * 2);
      this.plane(ctx, hl.x, hl.y, 0, () => {
        const hg = ctx.createRadialGradient(0, 0, 2, 0, 0, 60 * k);
        hg.addColorStop(0, '#000'); hg.addColorStop(0.35, 'rgba(88,28,135,.9)'); hg.addColorStop(1, 'rgba(88,28,135,0)');
        ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, 60 * k, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(216,180,254,.7)'; ctx.lineWidth = 2;
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, 0, (14 + i * 12) * k, t * (4 - i) + i, t * (4 - i) + i + 2.2); ctx.stroke(); }
      });
    }
    // teleport portals
    if (this.portals) PORTALS.forEach((p) => this.plane(ctx, p.x, p.y, 0.5, () => {
      // glow from a cached sprite instead of a per-frame shadowBlur pass
      if (!lo) { const gs = this.s.glowSprite(p.col); ctx.globalAlpha = 0.45; ctx.drawImage(gs, -22, -22, 44, 44); ctx.globalAlpha = 1; }
      ctx.strokeStyle = p.col; ctx.lineWidth = 3;
      for (let i = 0; i < 2; i++) { ctx.beginPath(); ctx.arc(0, 0, 13 - i * 5, t * (3 + i), t * (3 + i) + 4.2); ctx.stroke(); }
    }));
    // trap doors: invisible until found (a faint crack on the early levels)
    for (const d of this.doors) {
      const a = d.open > 0 ? 1 : d.found ? 0.5 : this.level <= 3 ? 0.07 : 0;
      if (!a) continue;
      this.plane(ctx, d.x, d.y, 0, () => {
        ctx.globalAlpha = a; ctx.fillStyle = d.open > 0 ? '#000' : 'rgba(0,0,0,.35)'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
        roundRect(ctx, -13, -9, 26, 18, 3); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(0, 9); ctx.stroke();
      });
    }
    // magnet field
    if (this.magnet) this.plane(ctx, this.magnet.x, this.magnet.y, 0, () => {
      ctx.strokeStyle = `rgba(248,113,113,${0.3 + 0.3 * Math.sin(t * 10)})`; ctx.lineWidth = 2;
      for (let r = 90; r > 25; r -= 25) { ctx.beginPath(); ctx.arc(0, 0, Math.max(2, r - ((t * 60) % 25)), 0, TAU); ctx.stroke(); }
    });
    // knocked-down drop targets leave a slot
    TARGETS.forEach((tg, i) => { if (this.targetsDown[i]) this.plane(ctx, tg.x, tg.y, 0, () => { ctx.fillStyle = 'rgba(34,211,238,.25)'; ctx.fillRect(-5, 0, 10, tg.h); }); });
    // ball shadows (the light is up-left, so they fall down-right)
    for (const b of this.balls) {
      if (b.limbo || (this.chaos?.kind === 'ghost' && b.inPlay)) continue;
      const by = b === this.plungerBall ? b.y + pull : b.y;
      this.plane(ctx, b.x + 4, by + 5, 0, () => { ctx.fillStyle = 'rgba(0,0,8,.45)'; ctx.beginPath(); ctx.ellipse(0, 0, R * 1.05, R * 0.95, 0, 0, TAU); ctx.fill(); });
    }
  }

  /** The walls stand up off the table: a lit face plus a glowing neon top edge. */
  drawWalls(ctx, lo) {
    const cam = this.cam, WH = 24;
    const segs = WALLS.concat(this.pinchWalls).map((w) => ({ w, z: Math.min(w[1], w[3]) })).sort((a, b) => a.z - b.z);
    for (const { w } of segs) {
      const [x1, y1, x2, y2] = w, len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
      const lit = 0.35 + 0.65 * Math.abs(nx * -0.5 + ny * -0.86);
      const q = [cam.at(x1, y1), cam.at(x2, y2), cam.at(x2, y2, WH), cam.at(x1, y1, WH)];
      ctx.fillStyle = `rgb(${Math.round(30 + 80 * lit)},${Math.round(22 + 58 * lit)},${Math.round(70 + 130 * lit)})`;
      ctx.beginPath(); q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
    }
    ctx.save();
    ctx.strokeStyle = '#c4b5fd'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    if (!lo) { ctx.shadowColor = '#a78bfa'; ctx.shadowBlur = 10; }
    ctx.beginPath();
    for (const { w } of segs) { const a = cam.at(w[0], w[1], WH), b = cam.at(w[2], w[3], WH); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    ctx.stroke();
    ctx.restore();
  }

  /** The two wall pieces that light up or move: the shooter-lane gate and the orbit diverter. */
  drawWallLights(ctx, lo) {
    const cam = this.cam;
    ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 3;
    if (!lo) ctx.shadowBlur = 10;
    if (!this.gateOpen) {
      ctx.strokeStyle = '#fbbf24'; ctx.shadowColor = '#fbbf24';
      const a = cam.at(GATE[0], GATE[1], 8), b = cam.at(GATE[2], GATE[3], 8);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    // orbit diverter
    this.divFlash = Math.max(0, (this.divFlash || 0) - 0.05);
    ctx.strokeStyle = this.divFlash > 0 ? '#fde047' : '#f472b6'; ctx.shadowColor = ctx.strokeStyle; ctx.lineWidth = 4;
    const d0 = cam.at(24, 292, 10), d1 = cam.at(56, 306, 10);
    ctx.beginPath(); ctx.moveTo(d0[0], d0[1]); ctx.lineTo(d1[0], d1[1]); ctx.stroke();
    ctx.restore();
  }

  /** Where to aim: every unfinished mission's targets get a pulsing amber ring painted on the
   *  table (the same amber as its bar in the HUD), so you can see what to shoot at, not just read it. */
  drawMissionMarks(ctx) {
    if (this.bonus || !this.missions?.length) return;
    const t = this.t, open = new Set(this.missions.filter((m) => m.have < m.need).map((m) => m.id));
    if (!open.size) return;
    const a = 0.6 + 0.3 * Math.sin(t * 5);                        // never fades below ~0.3, so it reads at any moment
    ctx.save();
    ctx.strokeStyle = `rgba(251,191,36,${a})`; ctx.lineWidth = 3; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -t * 18;
    const ring = (x, y, rx, ry = rx) => this.plane(ctx, x, y, 0, () => { ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.stroke(); });
    const box = (x, y, w, h) => this.plane(ctx, x, y, 0, () => { ctx.strokeRect(-w / 2, -h / 2, w, h); });
    if (open.has('bumpers')) for (const b of BUMPERS) ring(b.x, b.y, b.r + 9);
    if (open.has('saucer')) ring(SAUCER.x, SAUCER.y, SAUCER.r + 9);
    if (open.has('ufo') && this.ufo) ring(this.ufo.x, UFO_Y, 30, 16);
    if (open.has('spinner')) box((SPINNER.x1 + SPINNER.x2) / 2, SPINNER.y, SPINNER.x2 - SPINNER.x1 + 10, 26);
    if (open.has('lanes')) LANES.forEach((x, i) => { if (!this.lanesLit[i]) ring(x, 172, 15); });
    if (open.has('targets')) {
      // the drop targets stand up and hide a mark at their foot, so arrows on the table point at the bank
      ctx.setLineDash([]); ctx.fillStyle = `rgba(251,191,36,${a})`;
      TARGETS.forEach((tg, i) => { if (!this.targetsDown[i]) this.plane(ctx, tg.x - 22 - Math.sin(t * 5) * 3, tg.y + tg.h / 2, 0, () => { ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-4, -7); ctx.lineTo(-4, 7); ctx.closePath(); ctx.fill(); }); });
    }
    ctx.restore();
  }

  /** Everything that stands on the table, plus the balls — sorted far → near so they overlap properly. */
  drawStanding(ctx, lo, pull) {
    const s = this.s, t = this.t, cam = this.cam;
    const xf = ([x, y, z]) => cam.world(x, z, -y);                          // mesh coords: x, −height, table y
    const at = (gx, gy, sc = 1) => ([x, y, z]) => cam.world(gx + x * sc, gy + z * sc, -y * sc);
    const list = [];
    const mesh = (z, items, after) => list.push({ z, draw: () => { S.drawMeshes(ctx, cam, items, { edges: !lo }); after?.(); } });

    // pop bumpers
    this.bumpers.forEach((bu, i) => {
      const f = this.bumperFlash[i], col = ['#f472b6', '#22d3ee', '#a3e635'][i], cap = ['#fbcfe8', '#cffafe', '#ecfccb'][i];
      mesh(bu.y, [{ mesh: BUMPER(bu.r), xf: at(bu.x, bu.y, 1 + f * 0.08), pal: [col, '#0f172a', '#e2e8f0', f > 0 ? '#fde047' : cap] }], () => {
        if (f > 0 && !lo) { const [px, py, k] = cam.at(bu.x, bu.y, 18); const gl = ctx.createRadialGradient(px, py, 2, px, py, 46 * k); gl.addColorStop(0, 'rgba(253,224,71,' + 0.5 * f + ')'); gl.addColorStop(1, 'rgba(253,224,71,0)'); ctx.fillStyle = gl; ctx.fillRect(px - 50 * k, py - 50 * k, 100 * k, 100 * k); }
        this.plane(ctx, bu.x, bu.y, 18.5 * (1 + f * 0.08), () => { ctx.fillStyle = '#1e1b4b'; ctx.font = '900 10px system-ui'; ctx.textAlign = 'center'; ctx.fillText('100', 0, 4); });
      });
    });
    // slingshots
    SLINGS.forEach((sl, i) => {
      const m = S.mk(), fl = this.slingFlash[i] > 0;
      S.extrude(m, [sl.a, sl.b, sl.c], 0, 15, (e) => (e === 2 ? 3 : 0), 1);
      mesh(sl.b[1], [{ mesh: m, xf, pal: ['#2a1238', fl ? '#fde047' : '#4a1650', '#e2e8f0', fl ? '#fde047' : '#f472b6'] }]);
    });
    // drop targets
    TARGETS.forEach((tg, i) => {
      if (this.targetsDown[i]) return;
      const m = S.mk(); S.box(m, [tg.x - 5, -18, tg.y], [tg.x + 5, 0, tg.y + tg.h], 0, 1, 0);
      mesh(tg.y + tg.h / 2, [{ mesh: m, xf, pal: ['#0891b2', '#a5f3fc', '#e2e8f0'] }]);
    });
    // centre post
    if (this.post) mesh(POST.y, [{ mesh: PEG, xf: at(POST.x, POST.y), pal: ['#cbd5e1', '#475569', '#f8fafc'] }]);
    // spinner: a plate hanging from a wire across the left lane, spinning when hit
    {
      const cx = (SPINNER.x1 + SPINNER.x2) / 2, m = S.mk(), a = this.spinA, H0 = 22;
      S.box(m, [SPINNER.x1 + 1, -H0 - 1, SPINNER.y - 1], [SPINNER.x2 - 1, -H0 + 1, SPINNER.y + 1], 2);
      S.box(m, [SPINNER.x1, -H0 - 2, SPINNER.y - 2], [SPINNER.x1 + 4, 0, SPINNER.y + 2], 1); S.box(m, [SPINNER.x2 - 4, -H0 - 2, SPINNER.y - 2], [SPINNER.x2, 0, SPINNER.y + 2], 1);
      const corner = (u, v) => [cx + u, -(H0 - Math.cos(a) * v), SPINNER.y + Math.sin(a) * v];
      const plate = S.mk(); plate.v.push(corner(-15, 0), corner(15, 0), corner(15, 17), corner(-15, 17)); plate.f.push([0, 1, 2, 0], [0, 2, 3, 0]);
      mesh(SPINNER.y, [{ mesh: m, xf, pal: ['#94a3b8', '#475569', '#cbd5e1'] }, { mesh: plate, xf, twoSided: true, pal: [this.spin > 20 ? '#fde047' : '#e2e8f0'] }]);
    }
    // flippers
    for (const f of this.flippers) {
      const [tx, ty] = this.tip(f), dead = this.deadFlipper === this.flippers.indexOf(f), rev = this.chaos?.kind === 'reverse';
      if (dead && Math.random() < 0.3) this.s.fx.burst(...this.sp(tx, ty), { colors: ['#fde047', '#fff'], count: 2, speed: 90, life: 0.2 });
      const m = S.mk(); S.extrude(m, S.capsule(f.px, f.py, 9, tx, ty, 5.5), 0, 12, 0, 1);
      const cap = S.mk(); S.latheY(cap, [[-12, 4.5], [-15, 4.5], [-15, 0.01]], 10, 2, [f.px, 0, f.py]);
      mesh(Math.max(f.py, ty), [{ mesh: m, xf, pal: [dead ? '#475569' : rev ? '#8b5cf6' : '#dc2626', dead ? '#94a3b8' : '#f8fafc'] }, { mesh: cap, xf, pal: ['#94a3b8', '#94a3b8', '#cbd5e1'] }]);
    }
    // plunger
    {
      const m = S.mk(), y0 = LANE_Y + R + 2 + pull;
      S.box(m, [LANE_X - 5, -9, y0 + 6], [LANE_X + 5, -2, y0 + 50], 2, 2, 2);
      S.box(m, [LANE_X - 10, -13, y0], [LANE_X + 10, 0, y0 + 6], 0, 0, 0);
      mesh(y0, [{ mesh: m, xf, pal: ['#ef4444', '#94a3b8', '#cbd5e1'] }], () => {
        if (this.charging) { const a = cam.at(LANE_X - 14, 700), b = cam.at(LANE_X - 14, 700 - this.charge * 80); ctx.strokeStyle = '#fde047'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      });
    }
    // the UFO hovers above the table, beam down
    if (this.ufo) {
      const u = this.ufo, hov = 30 + Math.sin(t * 4) * 3;
      const lightsOn = Math.floor(t * 8) % 2 ? '#f472b6' : '#fde047';
      list.push({ z: UFO_Y - 1, draw: () => {
        const b0 = cam.at(u.x - 9, UFO_Y, hov - 4), b1 = cam.at(u.x + 9, UFO_Y, hov - 4), b2 = cam.at(u.x + 24, UFO_Y, 0), b3 = cam.at(u.x - 24, UFO_Y, 0);
        ctx.fillStyle = this.multiball ? 'rgba(253,224,71,.16)' : 'rgba(74,222,128,.16)';
        ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); ctx.lineTo(b1[0], b1[1]); ctx.lineTo(b2[0], b2[1]); ctx.lineTo(b3[0], b3[1]); ctx.closePath(); ctx.fill();
        this.plane(ctx, u.x, UFO_Y, 0, () => { ctx.fillStyle = this.multiball ? 'rgba(253,224,71,.25)' : 'rgba(74,222,128,.25)'; ctx.beginPath(); ctx.ellipse(0, 0, 24, 12, 0, 0, TAU); ctx.fill(); });
      } });
      mesh(UFO_Y, [{ mesh: SAUCER3D, xf: ([x, y, z]) => cam.world(u.x + x, UFO_Y + z, hov - y), pal: [u.flash > 0 ? '#fde047' : '#94a3b8', '#475569', '#a5f3fc', lightsOn] }], () => {
        if (!lo) { const [px, py, k] = cam.at(u.x, UFO_Y, hov); const gl = ctx.createRadialGradient(px, py, 4, px, py, 44 * k); const c = this.multiball ? '253,224,71' : '74,222,128'; gl.addColorStop(0, `rgba(${c},${0.18 + u.flash * 0.4})`); gl.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = gl; ctx.fillRect(px - 46 * k, py - 46 * k, 92 * k, 92 * k); }
        if (this.multiball) { const [px, py] = cam.at(u.x, UFO_Y, hov + 22); ctx.fillStyle = '#fde047'; ctx.font = '900 10px system-ui'; ctx.textAlign = 'center'; ctx.fillText('JACKPOT', px, py); }
      });
    }
    // magnet: a red horseshoe floating over its field
    if (this.magnet) {
      const m = this.magnet;
      list.push({ z: m.y, draw: () => {
        const [px, py, k] = cam.at(m.x, m.y, 16);
        ctx.save(); ctx.translate(px, py); ctx.scale(k, k);
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(0, 0, 10, Math.PI, 0); ctx.lineTo(10, 8); ctx.lineTo(4, 8); ctx.lineTo(4, 0); ctx.arc(0, 0, 4, 0, Math.PI, true); ctx.lineTo(-4, 8); ctx.lineTo(-10, 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-10, 6, 6, 2); ctx.fillRect(4, 6, 6, 2);
        ctx.restore();
      } });
    }
    // balls
    for (const b of this.balls) {
      if (b.limbo) continue;
      const y = b === this.plungerBall ? b.y + pull : b.y;
      list.push({ z: y, draw: () => {
        const [px, py, k] = cam.at(b.x, y, R), rr = R * k;
        if (this.chaos?.kind === 'ghost' && b.inPlay) {                       // 👻 invisible, with a rare flicker
          const flick = Math.sin(t * 9 + b.x * 0.05) > 0.93;
          ctx.strokeStyle = `rgba(226,232,240,${flick ? 0.55 : 0.05})`; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.stroke();
          return;
        }
        ctx.drawImage(s.gold ? this.goldSpr : this.ballSpr, px - rr, py - rr, rr * 2, rr * 2);
      } });
    }
    list.sort((a, b) => a.z - b.z);
    for (const it of list) it.draw();
  }

  /** Missions, clock and messages — flat on the screen, over the 3D table. */
  drawHud(ctx) {
    const s = this.s, t = this.t;
    // HUD: missions
    ctx.fillStyle = 'rgba(3,5,20,.8)'; ctx.fillRect(0, 0, W, 44);
    if (this.bonus) progressBar(ctx, 14, 12, W - 28, 20, s.bonusLeft / 15, '#e879f9', `★ MULTIBALL FRENZY · ${Math.ceil(s.bonusLeft)}s`);
    else {
      const n = this.missions.length, w = (W - 28 - (n - 1) * 8) / n;
      this.missions.forEach((m, i) => {
        progressBar(ctx, 14 + i * (w + 8), 12, w, 20, m.have / m.need, m.have >= m.need ? '#4ade80' : '#fbbf24',
          `${MISSIONS[m.id].icon} ${MISSIONS[m.id].short} ${m.have}/${m.need}`);
      });
    }
    if (!this.bonus) {
      ctx.fillStyle = 'rgba(3,5,20,.65)'; ctx.fillRect(0, 44, W, 20);
      ctx.font = '800 12px system-ui'; ctx.textAlign = 'left';
      ctx.fillStyle = this.mTime < 10 ? (Math.floor(t * 4) % 2 ? '#f87171' : '#fecaca') : '#e2e8f0';
      ctx.fillText(`⏱ ${Math.ceil(this.mTime)}s`, 14, 58);
      progressBar(ctx, 70, 49, 150, 8, this.mTime / this.mTimeMax, this.mTime < 10 ? '#f87171' : '#38bdf8');
      ctx.textAlign = 'right'; ctx.fillStyle = this.multiball ? '#f472b6' : '#a5f3fc';
      ctx.fillText(this.multiball ? '★ MULTIBALL — hit the UFO for JACKPOTS' : `🔒 Locks ${this.locks}/2`, W - 14, 58);
      if (this.chaos) {                                                     // active chaos event
        const c = CHAOS[this.chaos.kind];
        ctx.fillStyle = 'rgba(3,5,20,.7)'; ctx.fillRect(W / 2 - 110, 66, 220, 20);
        ctx.fillStyle = c.col; ctx.fillRect(W / 2 - 110, 83, 220 * (this.chaos.t / this.chaos.max), 3);
        ctx.textAlign = 'center'; ctx.font = '800 12px system-ui'; ctx.fillText(c.label.replace('!', ''), W / 2, 80);
      }
    }
    if (this.plungerBall && s.state === 'playing') {
      ctx.save(); ctx.globalAlpha = 0.6 + 0.3 * Math.sin(t * 5); ctx.fillStyle = '#fde047'; ctx.font = '800 14px system-ui'; ctx.textAlign = 'center';
      ctx.fillText(this.s.coarse ? 'Touch & hold, then let go to launch' : 'Hold SPACE, then let go to launch', 220, 690);
      ctx.restore();
      if (this.charging) { ctx.fillStyle = '#fde047'; ctx.fillRect(430, 700 - this.charge * 80, 6, this.charge * 80); }
    }
    if (this.tilted > 0) { ctx.fillStyle = '#f87171'; ctx.font = '900 40px system-ui'; ctx.textAlign = 'center'; ctx.fillText('TILT', 220, 360); }
    if (this.balls.some((b) => b.inPlay && this.t < b.saveUntil) && !this.bonus) {
      ctx.fillStyle = `rgba(74,222,128,${0.5 + 0.5 * Math.sin(t * 8)})`; ctx.font = '800 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText('BALL SAVE', 220, 710);
    }
    if (s.gold) { ctx.fillStyle = '#fbbf24'; ctx.font = '700 11px system-ui'; ctx.textAlign = 'left'; ctx.fillText('★ GOLDEN BALL', 26, 80); }
  }
}
