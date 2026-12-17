// ─────────────────────────────────────────────────────────────
//  EMBER SIEGE 3D — Zone 8, slot 43: a first-person maze shooter.
//
//  The Fire King's ember imps have taken over an ice fortress. You are the Iceman with a frost
//  blaster: tap fire for a snowball, HOLD fire to charge a big frost bolt that goes through imps and
//  bursts on a wall. A hit imp freezes into a block of ice and shatters into snow. Freeze every imp
//  and the lift out of the level opens.
//
//  Your frost shield takes one hit (an imp's touch, a thrown ember); the second costs a life. Frost
//  hearts give a pip back. From level 2 the imps lob embers that land where you stand (a ring on the
//  floor shows where): step off it. A frost bolt puts embers out on its way. When only two imps are
//  left they come looking for you, and the map shows where they are. Power-ups give ten seconds of
//  rapid fire, triple shot or bouncing snowballs; cinder brutes come from level 6; every 5th level is
//  the Ember Warden's hall (his own music). The deeper the level, the more of the ice is scorched.
//
//  Controls: ↑ ↓ walk, ← → turn (or WASD), Space or the mouse to fire (hold to charge), drag the
//  view to look. Phones: the roller-ball stick, and the FIRE button (hold to charge).
//
//  Gameplay randomness only from s.rng (Daily Challenge). Rules and the level maker: world.js.
// ─────────────────────────────────────────────────────────────
import { runGame, progressBar, clamp } from '../../assets/js/engine.js';
import { Sound } from '../../assets/js/audio.js';
import { drawIceman, PAL } from '../magma-escape/art.js';
import { HDRaycaster } from '../../assets/js/raycast-hd.js';
import { Thumbstick } from '../../assets/js/thumbstick.js';
import { makeTextures, makeSprites, drawBlaster } from './art.js';
import {
  FINAL_LEVEL, SPEED, BACK, TURN, PR, SHIELD, INVULN, SHOT_SPEED, SHOT_LIFE, SHOT_COOL, BOLT_SPEED, BOLT_LIFE,
  CHARGE_T, CHARGE_FROM, BOLT_DMG, BURST_R, AIM_ASSIST, IMP_R, TOUCH_R, EMBER_R, SIGHT, FREEZE_T, FLINCH_T, LAST_IMPS, QUIET_T, DODGE_COOL, HOP_SPEED, EMBER_T,
  makeLevel, open, tryMove, canSee, stepToward, isBoss, POWER_T, RAPID_COOL, SPREAD_A, BOSS_R, BOSS_TOUCH, FREEZE_PTS, EMBER_PTS, FLAKE_PTS, HEART_PTS, LIFT_PTS,
} from './world.js';

const ID = 'ember-siege';
const POWER_NAMES = { rapid: '⚡ RAPID FIRE!', spread: '✳ TRIPLE SHOT!', bounce: '↩ BOUNCING SNOWBALLS!' };
const W = 480, H = 720;
const VIEW = { x: 0, y: 44, w: 480, h: 500 };
const PANEL_Y = VIEW.y + VIEW.h;
const STICK = { x: 88, y: PANEL_Y + 88, r: 58 };             // the Crown Heist roller-ball stick
const FIRE = { x: W - 72, y: PANEL_Y + 88, r: 44 };           // 28 px clear of the screen edge
const BASE_Y = { stick: STICK.y, fire: FIRE.y };
const MAP = { x: 170, y: PANEL_Y + 14, s: 140 };
/** portrait bands: on a tall phone the stick and FIRE drop below the box, at thumb height */
function dropControls(bands) {
  const y = (bands?.bottom || 0) >= 150 ? H + bands.bottom * 0.52 : 0;
  STICK.y = y || BASE_Y.stick; FIRE.y = y || BASE_Y.fire;
}
const angDiff = (a) => Math.atan2(Math.sin(a), Math.cos(a));

const _ = null;
// a bright, bouncy tune in E minor that climbs like a raid on a fortress (one MIDI note or null per eighth)
const TUNE = [
  76, _, 79, 76, 83, _, 81, 79,   74, _, 78, 74, 81, _, 79, 78,
  72, _, 76, 72, 79, _, 78, 76,   71, _, 74, _, 78, 79, 81, _,
  76, _, 79, 76, 83, _, 84, 83,   81, _, 79, 78, 76, _, 78, 79,
  72, _, 71, _, 72, 74, 76, _,    71, _, 66, _, 71, 74, 78, _,
];
// the Ember Warden's theme: lower, darker, in D minor (his hall has its own music)
const WARDEN_TUNE = [
  74, _, _, 77, 76, _, 74, _,     75, _, 74, _, 70, _, 72, _,
  72, _, 75, 74, 72, _, 70, _,    73, _, _, 76, 73, _, 69, _,
  74, _, 77, 81, 79, _, 77, 76,   75, _, 77, 75, 74, _, 70, _,
  69, _, 73, 76, 79, _, 77, 76,   74, _, _, _, 62, _, _, _,
];
const MUSIC = { bpm: 128, style: 'siege', kit: 'frost', melody: TUNE };
const WARDEN_MUSIC = { bpm: 150, style: 'warden', kit: 'frost', melody: WARDEN_TUNE };

const LEVEL_INFO = {
  1: 'Walk with ↑ ↓, turn with ← → (touch: roll the stick, drag the view to look). Tap Space or click (FIRE on a phone) to throw a snowball. Freeze every ember imp to open the lift!',
  2: 'Now the imps lob embers! The orange ring shows where one will land: step off it. Grab the glowing power-ups!',
  3: 'HOLD fire to charge a big frost bolt. It goes through imps and bursts when it hits a wall.',
  4: 'Sparks! Little quick flames that rush at you. One snowball does it.',
  6: 'A CINDER BRUTE: big, slow and tough, and it lobs three embers at once. Charge a frost bolt for it!',
  7: 'More imps, and quicker ones. Use the rooms to get round them.',
  8: 'Frost hearts are hidden in the fortress now. Pick one up to mend your shield.',
};
const BOSS_INFO = {
  5: 'THE EMBER WARDEN! The Fire King\'s captain guards this hall. Freeze him with lots of snowballs, step off the rings, and when he lowers his head he charges: get behind a pillar! Frost hearts mend your shield.',
  10: 'The Warden is back, and now he calls sparks to help him. Freeze the sparks fast!',
  15: 'The Warden is quicker now, and his lines of embers are longer.',
  20: 'The last Warden, the strongest of them all. Then the fortress is yours!',
};

runGame({
  id: ID,
  width: W, height: H,
  lives: 3,
  extend: { maxH: 900, topShare: 0 },
  detail: true,                 // 🖥 Graphics HIGH / LOW (LOW = a smaller picture)
  finalLevel: FINAL_LEVEL,
  bonusLevels: [],              // every 5th level is the Ember Warden's hall instead of a bonus round
  comboWindow: 4,
  comboStep: 3,
  maxMultiplier: 4,
  music: MUSIC,
  winTitle: 'The fortress is frozen solid!',
  clearText: 'ALL IMPS FROZEN!',
  levelInfo: (level) => (isBoss(level) ? BOSS_INFO[level] : LEVEL_INFO[level]) || 'More imps, and they\'re getting faster. Keep that blaster cold!',
  titleHint: 'Freeze every ember imp with your frost blaster, then ride the lift out.',
  create: (shell) => new FrostRaid(shell),
});

// ── Sounds (all synthesised) ─────────────────────────────────
const SFX = {
  shot: (S) => { S.noise({ dur: 0.08, vol: 0.08, freq: 3200, to: 1400, type: 'bandpass' }); S.tone({ freq: 880, to: 520, dur: 0.08, type: 'triangle', vol: 0.05 }); },
  bolt: (S) => { S.tone({ freq: 300, to: 1600, dur: 0.25, type: 'sawtooth', vol: 0.06 }); S.noise({ dur: 0.3, vol: 0.12, freq: 5000, to: 1500, type: 'bandpass' }); },
  charge: (S, k) => S.tone({ freq: 400 + k * 900, dur: 0.06, type: 'sine', vol: 0.03 }),
  hit: (S) => { S.noise({ dur: 0.07, vol: 0.1, freq: 2200, type: 'bandpass' }); S.tone({ freq: 520, to: 380, dur: 0.07, type: 'square', vol: 0.04 }); },
  freeze: (S) => { S.tone({ freq: 1400, to: 2400, dur: 0.18, type: 'sine', vol: 0.08 }); S.noise({ dur: 0.25, vol: 0.12, freq: 7000, type: 'highpass' }); },
  shatter: (S, k = 0) => { for (let i = 0; i < 5; i++) S.tone({ freq: S.note(88 + ((i * 5 + k) % 12)), dur: 0.09, type: 'triangle', vol: 0.05, delay: i * 0.035 }); S.noise({ dur: 0.2, vol: 0.12, freq: 6000, type: 'highpass' }); },
  splat: (S) => S.noise({ dur: 0.06, vol: 0.06, freq: 1800, type: 'lowpass' }),
  burst: (S) => { S.noise({ dur: 0.4, vol: 0.18, freq: 4000, to: 800, type: 'bandpass' }); S.tone({ freq: 200, to: 90, dur: 0.3, type: 'sine', vol: 0.14 }); },
  throw: (S) => S.noise({ dur: 0.15, vol: 0.06, freq: 900, to: 400, type: 'bandpass' }),
  douse: (S) => { S.noise({ dur: 0.18, vol: 0.1, freq: 3000, to: 600, type: 'highpass' }); },
  ouch: (S) => { S.tone({ freq: 300, to: 120, dur: 0.25, type: 'square', vol: 0.08 }); S.noise({ dur: 0.2, vol: 0.12, freq: 700, type: 'lowpass' }); },
  giggle: (S) => [0, 3, 0, 5].forEach((d, i) => S.tone({ freq: S.note(79 + d), dur: 0.06, type: 'square', vol: 0.03, delay: i * 0.07 })),
  open: (S) => [0, 4, 7, 12, 16].forEach((d, i) => S.tone({ freq: S.note(72 + d), dur: 0.2, type: 'triangle', vol: 0.09, delay: i * 0.08 })),
  flake: (S, k = 0) => S.tone({ freq: S.note(84 + (k % 8)), dur: 0.12, type: 'sine', vol: 0.08 }),
  heart: (S) => [0, 7, 12].forEach((d, i) => S.tone({ freq: S.note(76 + d), dur: 0.14, type: 'sine', vol: 0.09, delay: i * 0.06 })),
  step: (S) => S.noise({ dur: 0.04, vol: 0.035, freq: 1600, type: 'highpass' }),
};

class FrostRaid {
  constructor(s) {
    this.s = s; this.t = 0;
    this.rc = new HDRaycaster(VIEW);
    this.stick = new Thumbstick(s, STICK, {
      view: VIEW,
      onLook: (da) => { if (this.p && !this.hurtT) this.p.a += da; },
      claim: (x, y) => Math.hypot(x - FIRE.x, y - FIRE.y) < FIRE.r + 10,
    });
    const art = makeTextures();
    this.tex = art.tex; this.floor = art.floor; this.ceil = art.ceil; this.spr = makeSprites();
    this.fingers = new Map();          // pointer id → 'fire' | 'other' (how each finger or mouse press started)
    this.startLevel(1, false);
  }

  reset() {}
  sfx(name, ...a) { SFX[name]?.(this.s.sound, ...a); }

  // ── Level ──────────────────────────────────────────────────
  startLevel(level) {
    const s = this.s, lv = makeLevel(level, s.rng);
    this.level = level; this.bonus = false; this.boss = lv.boss || null;
    this.power = null; this.powerT = 0; this.powersUsed = 0;
    this.map = lv.map; this.gw = lv.gw; this.gh = lv.gh; this.spec = lv.spec; this.exit = lv.exit; this.start = lv.start;
    this.items = lv.items;
    this.imps = lv.imps.map((c) => this.newImp(c));
    this.impsTotal = this.imps.length;
    this.shots = []; this.embers = []; this.fx = [];
    this.shield = SHIELD; this.inv = 0; this.hurtT = 0; this.done = 0;
    this.cool = 0; this.holdT = 0; this.held = false; this.kick = 0;
    this.frozenCount = 0; this.hitsTaken = 0; this.livesAtStart = s.lives; this.flakes = 0;
    this.liftOpen = false; this.lastCall = false; this.quiet = 0; this.restless = false;
    this.seen = Array.from({ length: this.gh }, () => new Array(this.gw).fill(false));
    this.placePlayer();
    this.setupLight();
  }

  newImp(c) {
    const sp = this.spec, kind = c.kind || 'imp';
    const hp = kind === 'spark' ? sp.sparkHp : kind === 'brute' ? sp.bruteHp : kind === 'boss' ? this.boss.hp : sp.hp;
    return { kind, x: c.x + 0.5, y: c.y + 0.5, home: { x: c.x, y: c.y }, tx: c.x, ty: c.y, hp, maxHp: hp, hunting: false, stun: 0, frozen: 0, gone: false, throwT: 1 + this.s.rng.range(0, sp.throwEvery), pose: 0, poseT: 0, hitT: 0, lx: -1, ly: -1 };
  }

  placePlayer() { this.p = { x: this.start.x, y: this.start.y, a: this.start.a, walk: 0 }; }

  open(x, y) { return open(this.map, x, y); }
  solid = (x, y) => !open(this.map, x, y);

  /** Wall lanterns at fixed spots (a pattern from the square's position: no random numbers used). */
  setupLight() {
    this.ids = new Int16Array(this.gw * this.gh);
    // the deeper you go, the more of the ice the imps have scorched (a pattern from the square's position)
    const heat = this.level >= 16 ? 40 : this.level >= 11 ? 25 : this.level >= 6 ? 10 : 0;
    for (let y = 0; y < this.gh; y++) for (let x = 0; x < this.gw; x++) {
      const id = this.map[y][x] || 0;
      this.ids[y * this.gw + x] = id === 1 && Math.abs((x * 2654435761) ^ (y * 40503)) % 100 < heat ? 4 : id;
    }
    // and the air gets warmer: the fog and the dark corners take on an ember glow
    const w = heat / 40;
    this.fogCol = [Math.round(26 + 34 * w), Math.round(40 - 6 * w), Math.round(74 - 30 * w)];
    this.ambient = [0.2 + 0.06 * w, 0.25 - 0.01 * w, 0.34 - 0.08 * w];
    this.lanterns = new Map(); this.lanternLights = [];
    const placed = [];
    for (let y = 1; y < this.gh - 1; y++) for (let x = 1; x < this.gw - 1; x++) {
      if (!this.map[y][x]) continue;
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        if (!this.open(x + dx, y + dy)) continue;
        const lx = x + 0.5 + dx * 0.8, ly = y + 0.5 + dy * 0.8;
        if (placed.some(([ax, ay]) => Math.hypot(ax - lx, ay - ly) < 4.2) || Math.abs((x * 73856093) ^ (y * 19349663) ^ (dx * 83492791 + dy * 7)) % 100 < 30) continue;
        placed.push([lx, ly]);
        this.lanterns.set(((y * 64 + x) * 4) + (dx === 1 ? 0 : dy === 1 ? 1 : dx === -1 ? 2 : 3), true);
        this.lanternLights.push({ x: lx, y: ly, r: 0.35, g: 0.75, b: 1.1, rad: 3.4 });
      }
    }
    this.rc.buildLights(this.gw, this.gh, this.lanternLights, (x, y) => this.solid(x, y));
  }

  // ── Input ──────────────────────────────────────────────────
  onAction(a) { if (a === 'action') this.pressFire(); }

  /** Fingers and mouse presses: a press that starts on FIRE (or, with a mouse, anywhere on the view) fires and holds. */
  readPointers() {
    const ptrs = this.s.input.pointers;
    let held = false;
    for (const id of [...this.fingers.keys()]) if (!ptrs?.has(id)) this.fingers.delete(id);
    if (ptrs) for (const [id, q] of ptrs) {
      if (!this.fingers.has(id)) {
        const onFire = Math.hypot(q.x - FIRE.x, q.y - FIRE.y) < FIRE.r + 10;
        const mouseView = !q.touch && q.y >= VIEW.y && q.y < VIEW.y + VIEW.h && Math.hypot(q.x - STICK.x, q.y - STICK.y) > STICK.r + 26;
        const kind = onFire || mouseView ? 'fire' : 'other';
        this.fingers.set(id, kind);
        if (kind === 'fire') this.pressFire();
      }
      if (this.fingers.get(id) === 'fire') held = true;
    }
    return held;
  }

  pressFire() {
    if (this.hurtT > 0 || this.s.state !== 'playing') return;
    if (this.cool <= 0) this.fire(false);
  }

  controls() {
    const inp = this.s.input, st = this.stick.axes();
    const fwd = (inp.isDown('up') ? 1 : 0) - (inp.isDown('down') ? 1 : 0) + st.fwd;
    const turn = (inp.isDown('right') ? 1 : 0) - (inp.isDown('left') ? 1 : 0) + st.turn;
    return { fwd: clamp(fwd, -1, 1), turn: clamp(turn, -1, 1) };
  }

  /** The direction a shot goes: straight ahead, or snapped onto an imp close to the aim (aim assist). */
  aimDir() {
    const p = this.p;
    let best = null, bd = AIM_ASSIST;
    for (const q of this.imps) {
      if (q.gone || q.frozen) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d > SIGHT + 2) continue;
      const da = Math.abs(angDiff(Math.atan2(q.y - p.y, q.x - p.x) - p.a));
      if (da < bd && canSee(this.map, p.x, p.y, q.x, q.y)) { bd = da; best = q; }
    }
    return best ? Math.atan2(best.y - this.p.y, best.x - this.p.x) : p.a;
  }

  fire(big) {
    const p = this.p, a = this.aimDir();
    const sx = p.x + Math.cos(p.a) * 0.25, sy = p.y + Math.sin(p.a) * 0.25;
    if (big) {
      this.shots.push({ x: sx, y: sy, dx: Math.cos(a) * BOLT_SPEED, dy: Math.sin(a) * BOLT_SPEED, life: BOLT_LIFE, big: true, hit: new Set(), frozeN: 0 });
      this.kick = 1; this.sfx('bolt'); this.s.fx.shake?.(4, 0.15);
    } else {
      const fan = this.power === 'spread' ? [a - SPREAD_A, a, a + SPREAD_A] : [a];
      for (const f of fan) this.shots.push({ x: sx, y: sy, dx: Math.cos(f) * SHOT_SPEED, dy: Math.sin(f) * SHOT_SPEED, life: SHOT_LIFE, big: false, bounce: this.power === 'bounce' ? 1 : 0 });
      this.kick = 0.55; this.cool = this.power === 'rapid' ? RAPID_COOL : SHOT_COOL; this.sfx('shot');
    }
  }

  onLifeLost() {
    this.placePlayer();
    this.shield = SHIELD; this.inv = INVULN; this.hurtT = 0; this.holdT = 0;
    this.embers = []; this.shots = [];
    for (const q of this.imps) {
      if (q.gone || q.frozen) continue;
      q.x = q.home.x + 0.5; q.y = q.home.y + 0.5; q.tx = q.home.x; q.ty = q.home.y; q.hunting = false; q.stun = 1.5; q.throwT = 1.5 + this.s.rng.range(0, 1);
      q.rushT = 0; q.windT = 0; q.volleyT = 3;
    }
  }

  idle(dt) { this.t += dt; }

  // ── Update ─────────────────────────────────────────────────
  /** The Warden's hall has its own theme; the fortress march comes back after it. Music only. */
  music() {
    const L = this.level;
    if (!Sound.musicPlaying) { this.musicFor = null; return; }   // switched off (or paused): pick up again when it's back
    if (this.musicFor === L) return;
    this.musicFor = L;
    const boss = isBoss(L), m = boss ? WARDEN_MUSIC : MUSIC;
    Sound.startMusic(m);
    Sound.setTempo(boss ? m.bpm + L : m.bpm * Math.min(1.35, 1 + (L - 1) * 0.018));
  }

  update(dt) {
    const s = this.s, p = this.p, L = this.level;
    this.t += dt;
    this.music();
    if (this.kick > 0) this.kick = Math.max(0, this.kick - dt * 5);
    if (this.cool > 0) this.cool -= dt;
    if (this.powerT > 0) { this.powerT -= dt; if (this.powerT <= 0) { this.power = null; this.powerT = 0; } }
    if (this.inv > 0) this.inv -= dt;
    if (this.hurtT > 0) { this.hurtT -= dt; if (this.hurtT <= 0) s.hurt(); return; }

    // walking
    const c = this.controls();
    p.a += c.turn * TURN * dt;
    const sp = SPEED * dt * (c.fwd < 0 ? c.fwd * BACK : c.fwd);
    const ox = p.x, oy = p.y;
    if (sp) {
      tryMove(this.map, p, Math.cos(p.a) * sp, Math.sin(p.a) * sp, PR);
      const w0 = p.walk; p.walk += dt * 9 * Math.abs(c.fwd);
      if (Math.floor(p.walk / Math.PI) !== Math.floor(w0 / Math.PI)) this.sfx('step');
    }
    p.vx = (p.x - ox) / dt; p.vy = (p.y - oy) / dt;
    const px = Math.floor(p.x), py = Math.floor(p.y);
    for (let y = py - 2; y <= py + 2; y++) for (let x = px - 2; x <= px + 2; x++) if (y >= 0 && x >= 0 && y < this.gh && x < this.gw) this.seen[y][x] = true;

    // fire: tap for a snowball, hold for a frost bolt (let go when it's full)
    const held = this.readPointers() || s.input.isDown('action');
    if (held) {
      const was = this.holdT; this.holdT += dt;
      if (this.holdT >= CHARGE_FROM && Math.floor(was * 8) !== Math.floor(this.holdT * 8) && this.holdT < CHARGE_T + 0.1) this.sfx('charge', Math.min(1, this.holdT / CHARGE_T));
    } else {
      if (this.holdT >= CHARGE_T) this.fire(true);
      this.holdT = 0;
    }

    this.updateShots(dt);
    this.updateEmbers(dt);
    if (this.hurtT > 0) return;
    this.updateImps(dt);
    if (this.hurtT > 0) return;

    // pick-ups
    for (const it of this.items) {
      if (it.got || Math.hypot(it.x - p.x, it.y - p.y) > 0.5) continue;
      if (it.kind === 'flake') { it.got = true; this.flakes++; s.award(FLAKE_PTS(L), W / 2, VIEW.y + 260, { color: '#bae6fd', size: 14 }); this.sfx('flake', this.flakes); }
      else if (POWER_NAMES[it.kind]) {
        it.got = true; this.power = it.kind; this.powerT = POWER_T; this.powersUsed++;
        s.award(HEART_PTS(L), W / 2, VIEW.y + 240, { color: '#a5f3fc', size: 16 });
        s.fx.text(W / 2, VIEW.y + 200, POWER_NAMES[it.kind], { color: '#67e8f9', size: 22 }); this.sfx('heart');
        if (this.powersUsed >= 2) s.unlock('powered');
      }
      else if (it.kind === 'heart' && this.shield < SHIELD) { it.got = true; this.shield++; s.award(HEART_PTS(L), W / 2, VIEW.y + 240, { color: '#7dd3fc', size: 16 }); s.fx.text(W / 2, VIEW.y + 200, '💙 SHIELD MENDED', { color: '#7dd3fc', size: 20 }); this.sfx('heart'); }
    }
    // the lift
    if (this.liftOpen && px === this.exit.x && py === this.exit.y) this.escape();
    else if (!this.liftOpen && px === this.exit.x && py === this.exit.y && (!this.liftWarn || this.t - this.liftWarn > 2)) {
      this.liftWarn = this.t;
      const left = this.impsLeft();
      s.fx.text(W / 2, VIEW.y + 200, `🔥 Freeze ${left} more imp${left > 1 ? 's' : ''} to open the lift`, { color: '#fdba74', size: 18 });
    }
  }

  impsLeft() { return this.imps.filter((q) => !q.gone && !q.frozen).length; }

  updateShots(dt) {
    const s = this.s, L = this.level;
    for (const b of this.shots) {
      b.life -= dt;
      const steps = b.big ? 3 : 4;
      for (let k = 0; k < steps && b.life > 0; k++) {
        b.x += b.dx * dt / steps; b.y += b.dy * dt / steps;
        if (!this.open(Math.floor(b.x), Math.floor(b.y))) {
          const ox = b.x - b.dx * dt / steps, oy = b.y - b.dy * dt / steps;
          if (b.bounce > 0) {
            // BOUNCE: off the wall once, like a ball
            const hx = !this.open(Math.floor(b.x), Math.floor(oy)), hy = !this.open(Math.floor(ox), Math.floor(b.y));
            if (hx || !hy) b.dx = -b.dx;
            if (hy || !hx) b.dy = -b.dy;
            b.x = ox; b.y = oy; b.bounce--; b.life = Math.max(b.life, 0.6); this.sfx('splat');
            continue;
          }
          b.x = ox; b.y = oy;
          if (b.big) this.burst(b); else { this.sfx('splat'); this.puff(b.x, b.y, '#e0f2fe', 5); }
          b.life = 0; break;
        }
        // knock an ember out of the air
        if (b.big) for (const e of this.embers) if (!e.dead && e.h < 1 && Math.hypot(e.x - b.x, e.y - b.y) < 0.45) {
          e.dead = true; s.award(EMBER_PTS(L), W / 2, VIEW.y + 210, { chain: true, color: '#fde68a', size: 13 }); this.sfx('douse'); this.puff(e.x, e.y, '#cbd5e1', 6);
          if (!b.big) b.life = 0;
        }
        if (b.life <= 0) break;
        for (const q of this.imps) {
          if (q.gone || q.frozen || (b.hit && b.hit.has(q))) continue;
          if (Math.hypot(q.x - b.x, q.y - b.y) > this.radius(q) + (b.big ? 0.2 : 0.08)) continue;
          this.damage(q, b.big ? BOLT_DMG : 1, b);
          if (b.big) b.hit.add(q); else { b.life = 0; break; }
        }
      }
    }
    this.shots = this.shots.filter((b) => b.life > 0);
  }

  /** How big an imp is, for snowballs. */
  radius(q) { return q.kind === 'boss' ? BOSS_R : q.kind === 'brute' ? 0.45 : q.kind === 'spark' ? 0.26 : IMP_R; }

  /** A frost bolt bursts on a wall: imps close by take 2. */
  burst(b) {
    this.sfx('burst'); this.s.fx.shake?.(6, 0.25); this.puff(b.x, b.y, '#a5f3fc', 14, 1.4);
    for (const q of this.imps) if (!q.gone && !q.frozen && !b.hit.has(q) && Math.hypot(q.x - b.x, q.y - b.y) < BURST_R && canSee(this.map, b.x, b.y, q.x, q.y)) { this.damage(q, 2, b); b.hit.add(q); }
  }

  damage(q, n, shot) {
    const s = this.s;
    q.hp = Math.max(0, q.hp - n); q.hitT = 0.15; q.hunting = true;
    if (q.kind !== 'boss') q.stun = Math.max(q.stun, q.kind === 'brute' ? FLINCH_T * 0.4 : FLINCH_T);
    if (q.hp > 0) { this.sfx('hit'); return; }
    q.frozen = q.kind === 'boss' ? FREEZE_T * 2.5 : FREEZE_T; this.frozenCount++; this.quiet = 0; this.restless = false;
    this.sfx('freeze');
    const pts = FREEZE_PTS(this.level) * (q.kind === 'boss' ? 10 : q.kind === 'brute' ? 3 : 1);
    s.award(pts, W / 2, VIEW.y + 180, { chain: true, color: '#a5f3fc', size: q.kind === 'boss' ? 30 : 20 });
    s.unlock('firstfreeze');
    if (q.kind === 'brute') s.unlock('brute');
    if (q.kind === 'boss') {
      s.unlock('warden'); s.fx.shake?.(12, 0.6); s.fx.flash?.('#e0f2fe', 0.5);
      s.fx.text(W / 2, VIEW.y + 120, 'THE WARDEN IS FROZEN!', { color: '#a5f3fc', size: 30, life: 2 });
      if (this.hitsTaken === 0) s.unlock('wardenclean');
      // his sparks go out with him
      for (const o of this.imps) if (o !== q && !o.gone && !o.frozen) { o.frozen = FREEZE_T; o.hp = 0; this.frozenCount++; }
    }
    if (shot?.big) { shot.frozeN = (shot.frozeN || 0) + 1; if (shot.frozeN >= 2) s.unlock('double'); }
    if (this.impsLeft() === 0) this.openLift();
  }

  openLift() {
    if (this.liftOpen) return;
    this.liftOpen = true;
    this.sfx('open');
    this.s.fx.text(W / 2, VIEW.y + 150, 'THE LIFT IS OPEN!', { color: '#86efac', size: 30, life: 1.6 });
    this.rc.buildLights(this.gw, this.gh, [...this.lanternLights, { x: this.exit.x + 0.5, y: this.exit.y + 0.5, r: 0.4, g: 1.1, b: 0.5, rad: 3 }], (x, y) => this.solid(x, y));
  }

  /** An imp lobs an ember in an arc at where you stand (from level 5 a little ahead of where you're
   *  walking), a touch off. It lands EMBER_T-ish later and burns whoever is within EMBER_R. */
  lob(q, p, d, side = 0) {
    const s = this.s, sp = this.spec;
    const T = Math.max(EMBER_T, d / sp.emberSpeed), lead = T * sp.lead;
    // side: how far off to one side of the line from the thrower to you (a brute's fan, the Warden's line)
    const ux = (p.x - q.x) / (d || 1), uy = (p.y - q.y) / (d || 1);
    let tx = p.x + (p.vx || 0) * lead + s.rng.range(-sp.spread, sp.spread) * d - uy * side, ty = p.y + (p.vy || 0) * lead + s.rng.range(-sp.spread, sp.spread) * d + ux * side;
    // it can't land in a wall or out of the imp's sight: then it's thrown at where you are
    if (!this.open(Math.floor(tx), Math.floor(ty)) || !canSee(this.map, q.x, q.y, tx, ty)) { tx = p.x; ty = p.y; }
    this.embers.push({ x0: q.x, y0: q.y, x: q.x, y: q.y, tx, ty, t: 0, T, h: 0.55 });
  }

  updateEmbers(dt) {
    const p = this.p;
    for (const e of this.embers) {
      if (e.dead) continue;
      e.t += dt;
      const u = Math.min(1, e.t / e.T);
      e.x = e.x0 + (e.tx - e.x0) * u; e.y = e.y0 + (e.ty - e.y0) * u; e.h = 0.55 * (1 - u) + 1.6 * u * (1 - u) * Math.min(1.4, e.T);
      if (u < 1) continue;
      e.dead = true; this.sfx('splat'); this.puff(e.x, e.y, '#fb923c', 8, 0.8);
      if (Math.hypot(e.tx - p.x, e.ty - p.y) < EMBER_R) { this.hit('ember'); if (this.hurtT > 0) return; }
    }
    this.embers = this.embers.filter((e) => !e.dead);
  }

  /** The player is burnt: a shield pip, or the last one costs a life. */
  hit(what) {
    const s = this.s;
    if (this.inv > 0 || this.hurtT > 0) return;
    this.shield--; this.hitsTaken++; this.inv = INVULN;
    s.fx.flash?.('#f97316', 0.35); s.fx.shake?.(8, 0.3); this.sfx('ouch');
    if (this.shield > 0) { s.fx.text(W / 2, VIEW.y + 200, what === 'ember' ? 'OUCH! AN EMBER!' : 'OUCH! HOT!', { color: '#fdba74', size: 22 }); return; }
    s.fx.text(W / 2, VIEW.y + 190, 'MELTED!', { color: '#f87171', size: 36, life: 1.2 });
    this.hurtT = 0.7;
  }

  updateImps(dt) {
    const s = this.s, p = this.p, sp = this.spec, px = Math.floor(p.x), py = Math.floor(p.y);
    const left = this.impsLeft();
    this.quiet += dt;
    if (this.quiet >= QUIET_T && left > LAST_IMPS && !this.restless) { this.restless = true; s.fx.text(W / 2, VIEW.y + 140, 'THE IMPS ARE COMING FOR YOU!', { color: '#fdba74', size: 18, life: 1.6 }); }
    const last = left <= LAST_IMPS || this.restless;
    if (last && left > 0 && !this.lastCall) { this.lastCall = true; s.fx.text(W / 2, VIEW.y + 140, `${left === 1 ? 'ONE IMP LEFT' : 'TWO IMPS LEFT'}: CHECK THE MAP!`, { color: '#fdba74', size: 18, life: 1.6 }); }
    this.nearest = 99;
    for (const q of this.imps) {
      if (q.gone) continue;
      if (q.frozen > 0) {
        q.frozen -= dt;
        if (q.frozen <= 0) { q.gone = true; q.frozen = 0; this.sfx('shatter', this.frozenCount); this.puff(q.x, q.y, '#f0f9ff', 18, 1.2); }
        continue;
      }
      q.hitT = Math.max(0, q.hitT - dt);
      q.poseT += dt;
      if (q.kind === 'boss') { this.updateBoss(q, dt); if (this.hurtT > 0) return; continue; }
      if (q.stun > 0) { q.stun -= dt; continue; }
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      const sees = d < SIGHT && canSee(this.map, q.x, q.y, p.x, p.y);
      if (sees && !q.hunting) {
        q.hunting = true; if (d < 6) this.sfx('giggle');
        // it calls its friends close by
        if (sp.alert) for (const o of this.imps) if (o !== q && !o.gone && !o.frozen && !o.hunting && Math.hypot(o.x - q.x, o.y - q.y) < sp.alert) o.hunting = true;
      }
      if (last) q.hunting = true;
      else if (q.hunting && d > SIGHT + 4) q.hunting = false;
      // throw an ember when it can see you
      if (sp.throws && (q.kind === 'imp' || q.kind === 'brute')) {
        q.throwT -= dt;
        if (q.throwT <= 0 && sees && d > 1.4) {
          q.throwT = sp.throwEvery * (q.kind === 'brute' ? 1.5 : 1) * (0.85 + s.rng.range(0, 0.3));
          if (q.kind === 'brute') for (const off of [-1, 0, 1]) this.lob(q, p, d, off * 1.0); else this.lob(q, p, d);
          q.throwPose = 0.3; this.sfx('throw');
        } else if (q.throwT <= 0) q.throwT = 0.3;
      }
      if (q.throwPose > 0) q.throwPose -= dt;
      // from level 5 an imp may hop aside from a snowball coming straight at it
      q.dodgeT = (q.dodgeT || 0) - dt;
      if (sp.dodge && q.dodgeT <= 0 && q.kind !== 'brute') this.dodge(q);
      const gx = Math.floor(q.x), gy = Math.floor(q.y);
      // a thrower that can see you stops a little way off
      if (q.hopT > 0) q.hopT -= dt;
      const hold = (q.kind === 'imp' || q.kind === 'brute') && sp.keep && sees && d < sp.keep && !(q.hopT > 0);
      // a thrower standing off you shuffles sideways now and then, so it's harder to hit
      if (hold && sp.strafe) { q.strafeT = (q.strafeT ?? sp.strafe) - dt; if (q.strafeT <= 0) { q.strafeT = sp.strafe * (0.7 + s.rng.range(0, 0.6)); this.sidestep(q, p.x - q.x, p.y - q.y); } }
      if (!hold && !(q.hopT > 0) && Math.hypot(q.tx + 0.5 - q.x, q.ty + 0.5 - q.y) < 0.06) {
        if (q.hunting) [q.tx, q.ty] = stepToward(this.map, gx, gy, px, py);
        else {
          const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [gx + dx, gy + dy]).filter(([x, y]) => this.open(x, y));
          const fwd = opts.filter(([x, y]) => x !== q.lx || y !== q.ly);
          [q.tx, q.ty] = s.rng.pick(fwd.length ? fwd : opts);
          q.lx = gx; q.ly = gy;
        }
      }
      if (!hold) {
        const fast = q.kind === 'spark' ? sp.sparkSpeed : q.kind === 'brute' ? sp.speed * 0.65 : sp.speed, v = (q.hopT > 0 ? HOP_SPEED : q.hunting ? fast : fast * 0.55) * dt, dx = q.tx + 0.5 - q.x, dy = q.ty + 0.5 - q.y, dl = Math.hypot(dx, dy) || 1;
        q.x += dx / dl * Math.min(v, dl); q.y += dy / dl * Math.min(v, dl);
      }
      const d2 = Math.hypot(q.x - p.x, q.y - p.y);
      if (d2 < this.nearest) this.nearest = d2;
      if (d2 < (q.kind === 'brute' ? TOUCH_R + 0.15 : TOUCH_R) && this.inv <= 0) {
        this.hit('touch');
        // the imp hops back, giggling
        q.stun = 1; [q.tx, q.ty] = [gx, gy]; q.x = gx + 0.5; q.y = gy + 0.5;
        if (this.hurtT > 0) return;
      }
    }
  }

  /** The Ember Warden: walks at you and stands off, lobs a line of embers across you (step forward or
   *  back off it), calls sparks (from the second Warden) and charges when he lowers his head. */
  updateBoss(q, dt) {
    const s = this.s, p = this.p, B = this.boss;
    const d = Math.hypot(q.x - p.x, q.y - p.y), sees = canSee(this.map, q.x, q.y, p.x, p.y);
    if (sees) q.hunting = true;
    q.volleyT = (q.volleyT ?? 2.5) - dt; q.summonT = (q.summonT ?? B.summonEvery * 0.6) - dt; q.chargeT = (q.chargeT ?? B.chargeEvery) - dt;
    if (q.throwPose > 0) q.throwPose -= dt;
    if (q.windT > 0) {                                     // lowering his head before a charge
      q.windT -= dt;
      if (q.windT <= 0) { q.rushT = 1.1; q.rushA = Math.atan2(p.y - q.y, p.x - q.x); this.sfx('burst'); }
    } else if (q.rushT > 0) {
      q.rushT -= dt;
      const ox = q.x, oy = q.y;
      tryMove(this.map, q, Math.cos(q.rushA) * B.chargeSpeed * dt, Math.sin(q.rushA) * B.chargeSpeed * dt, 0.45);
      if (Math.hypot(q.x - ox, q.y - oy) < B.chargeSpeed * dt * 0.3) { q.rushT = 0; s.fx.shake?.(8, 0.3); this.puff(q.x, q.y, '#e0f2fe', 12); }
      q.tx = Math.floor(q.x); q.ty = Math.floor(q.y);
    } else {
      if (sees && q.volleyT <= 0 && d > 1.6) {
        q.volleyT = B.volleyEvery * (0.9 + s.rng.range(0, 0.2)); q.throwPose = 0.5; this.sfx('throw');
        const n = B.volley;
        for (let i = 0; i < n; i++) this.lob(q, p, d, (i - (n - 1) / 2) * 0.95);
      }
      if (B.summonEvery && q.summonT <= 0) {
        q.summonT = B.summonEvery;
        const mine = this.imps.filter((o) => o.summoned && !o.gone && !o.frozen).length;
        const gx = Math.floor(q.x), gy = Math.floor(q.y);
        const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [gx + dx, gy + dy]).filter(([x, y]) => this.open(x, y));
        if (mine < B.summonMax && spots.length) {
          const [x, y] = s.rng.pick(spots), o = this.newImp({ x, y, kind: 'spark' });
          o.summoned = true; o.hunting = true; o.stun = 0.6; this.imps.push(o); this.impsTotal++;
          this.sfx('giggle'); s.fx.text(W / 2, VIEW.y + 130, 'THE WARDEN CALLS HIS SPARKS!', { color: '#fdba74', size: 16 });
        }
      }
      if (B.chargeEvery && q.chargeT <= 0 && sees && d > 2) { q.chargeT = B.chargeEvery; q.windT = 0.8; this.sfx('ouch'); }
      // walk towards you and stand off at about 4 squares
      const gx = Math.floor(q.x), gy = Math.floor(q.y);
      if (Math.hypot(q.tx + 0.5 - q.x, q.ty + 0.5 - q.y) < 0.06 && q.hunting && (!sees || d > 4)) [q.tx, q.ty] = stepToward(this.map, gx, gy, Math.floor(p.x), Math.floor(p.y));
      const dx = q.tx + 0.5 - q.x, dy = q.ty + 0.5 - q.y, dl = Math.hypot(dx, dy) || 1, v = B.speed * dt;
      q.x += dx / dl * Math.min(v, dl); q.y += dy / dl * Math.min(v, dl);
    }
    const d2 = Math.hypot(q.x - p.x, q.y - p.y);
    if (d2 < this.nearest) this.nearest = d2;
    if (d2 < BOSS_TOUCH && this.inv <= 0) {
      this.hit('touch');
      // he stops and steps back to the middle of his square
      q.rushT = 0; q.windT = 0; q.tx = Math.floor(q.x); q.ty = Math.floor(q.y);
    }
  }

  /** A snowball or bolt is about to hit q: maybe hop to an open square beside it, across the shot's line. */
  dodge(q) {
    const s = this.s;
    const b = this.shots.find((o) => { const rx = q.x - o.x, ry = q.y - o.y, v = Math.hypot(o.dx, o.dy), along = (rx * o.dx + ry * o.dy) / v; return along > 0.6 && along < 2.4 && Math.abs(rx * o.dy - ry * o.dx) / v < IMP_R + 0.1; });
    if (!b) return false;
    q.dodgeT = DODGE_COOL;
    if (!s.rng.chance(this.spec.dodge)) return false;
    if (this.sidestep(q, b.dx, b.dy)) this.sfx('giggle');
    return false;
  }

  /** Hop to an open square beside q, across the line (lx, ly). */
  sidestep(q, lx, ly) {
    const gx = Math.floor(q.x), gy = Math.floor(q.y), side = Math.abs(lx) > Math.abs(ly) ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]];
    const opts = side.filter(([dx, dy]) => this.open(gx + dx, gy + dy));
    if (!opts.length) return false;
    const [dx, dy] = this.s.rng.pick(opts);
    q.tx = gx + dx; q.ty = gy + dy; q.hopT = 0.45;
    return true;
  }

  escape() {
    const s = this.s, L = this.level;
    if (this.done === L || s.state !== 'playing') return;
    this.done = L; this.liftAt = typeof performance !== 'undefined' ? performance.now() : 0;
    s.award(LIFT_PTS(L, this.shield), W / 2, VIEW.y + 200, { color: '#86efac', size: 26 });
    s.fx.text(W / 2, VIEW.y + 150, 'UP AND OUT!', { color: '#86efac', size: 38, life: 1.4 });
    if (L >= 3 && this.hitsTaken === 0) s.unlock('untouched');
    if (L >= FINAL_LEVEL) s.unlock('alllevels');
    s.completeLevel();
  }

  /** Cosmetic snow / steam puffs (Math.random: they change nothing in the game). */
  puff(x, y, color, n = 8, k = 1) {
    if (typeof document === 'undefined' || !this.fx) return;
    for (let i = 0; i < n; i++) this.fx.push({ x, y, h: 0.5, vx: (Math.random() - 0.5) * 2 * k, vy: (Math.random() - 0.5) * 2 * k, vh: Math.random() * 1.5 * k, life: 0.5 + Math.random() * 0.4, color });
  }

  // ── Draw ───────────────────────────────────────────────────
  render(ctx) {
    const s = this.s, p = this.p, t = this.t, spr = this.spr, lo = s.lowDetail;
    dropControls(s.bands);
    const now = performance.now(), rdt = s.state === 'playing' ? Math.min(0.05, (now - (this.rtPrev || now)) / 1000) : 0; this.rtPrev = now;
    ctx.fillStyle = '#0b1630'; ctx.fillRect(0, 0, W, H);
    // the imps and embers carry their own warm light
    const warm = [];
    for (const q of this.imps) if (!q.gone && !q.frozen && Math.hypot(q.x - p.x, q.y - p.y) < 10) warm.push({ x: q.x, y: q.y, r: 1.2, g: 0.55, b: 0.18, rad: 2.2 });
    for (const e of this.embers) if (Math.hypot(e.x - p.x, e.y - p.y) < 9) warm.push({ x: e.x, y: e.y, r: 1.1, g: 0.6, b: 0.2, rad: 1.3 });
    for (const b of this.shots) if (b.big) warm.push({ x: b.x, y: b.y, r: 0.4, g: 0.9, b: 1.3, rad: 2 });
    this.rc.moveLights(warm, (x, y) => this.solid(x, y));

    const sprites = [];
    for (const it of this.items) {
      if (it.got) continue;
      if (it.kind === 'flake') sprites.push({ x: it.x, y: it.y, ...spr.flake, scale: 0.5, lift: 0.15 + Math.sin(t * 2.5 + it.x) * 0.05, wide: 0.5 + 0.5 * Math.abs(Math.cos(t * 1.8 + it.y)), minLight: 0.5 });
      else if (it.kind === 'heart') sprites.push({ x: it.x, y: it.y, ...spr.heart, scale: 0.5, lift: 0.1 + Math.sin(t * 3) * 0.04, minLight: 0.6 });
      else if (spr[it.kind]) sprites.push({ x: it.x, y: it.y, ...spr[it.kind], scale: 0.55, lift: 0.12 + Math.sin(t * 3 + it.x) * 0.06, minLight: 0.6 });
    }
    sprites.push({ x: this.exit.x + 0.5, y: this.exit.y + 0.5, ...(this.liftOpen ? spr.liftOpen : spr.liftShut), scale: 1, minLight: 0.5 });
    for (const q of this.imps) {
      if (q.gone) continue;
      if (q.frozen > 0 && q.kind === 'boss') { sprites.push({ x: q.x, y: q.y, ...spr.warden[3], scale: 1.25, minLight: 0.6, wide: 1 + Math.sin(t * 30) * 0.02 }); continue; }
      if (q.frozen > 0) { sprites.push({ x: q.x, y: q.y, ...(q.kind === 'brute' ? spr.brute[3] : spr.frozen), scale: q.kind === 'brute' ? 0.95 : 0.75, minLight: 0.55, wide: 1 + (FREEZE_T - q.frozen) * 0.08 }); continue; }
      if (q.kind === 'spark') { sprites.push({ x: q.x, y: q.y, ...spr.spark[q.hitT > 0 ? 2 : Math.floor(q.poseT * 8 + q.home.x) % 2], scale: 0.5, minLight: 0.6, lift: 0.08 + Math.abs(Math.sin(q.poseT * 9 + q.home.y)) * 0.1 }); continue; }
      const pose = q.hitT > 0 ? 3 : q.throwPose > 0 ? 2 : Math.floor(q.poseT * 4 + q.home.x) % 2;
      if (q.kind === 'boss') { sprites.push({ x: q.x, y: q.y, ...spr.warden[q.windT > 0 ? (Math.sin(t * 30) > 0 ? 3 : 0) : pose], scale: 1.25, minLight: 0.6, lift: q.rushT > 0 ? Math.abs(Math.sin(t * 18)) * 0.05 : 0 }); continue; }
      if (q.kind === 'brute') { sprites.push({ x: q.x, y: q.y, ...spr.brute[pose], scale: 0.95, minLight: 0.55, lift: Math.abs(Math.sin(q.poseT * 4)) * 0.03 }); continue; }
      sprites.push({ x: q.x, y: q.y, ...spr.imp[pose], scale: 0.72, minLight: 0.55, lift: Math.abs(Math.sin(q.poseT * 6 + q.home.y)) * 0.06, alpha: q.stun > 0.3 ? 0.7 : 1 });
    }
    for (const e of this.embers) sprites.push({ x: e.x, y: e.y, ...spr.ember, scale: 0.45, lift: e.h - 0.1 });
    for (const b of this.shots) sprites.push({ x: b.x, y: b.y, ...(b.big ? spr.bolt : s.gold ? spr.goldball : spr.snowball), scale: b.big ? 0.7 : 0.4, lift: b.big ? 0.15 : 0.32 });
    const bob = Math.sin(p.walk) * 4;
    this.rc.setRes(lo ? 240 : 360);
    this.rc.render(ctx, { x: p.x, y: p.y, a: p.a, bob }, {
      ids: this.ids, mapW: this.gw, mapH: this.gh, tex: this.tex,
      floor: this.floor, ceil: this.ceil,
      faceTex: (x, y, fx, fy, id) => {
        if (!this.lanterns.has(((y * 64 + x) * 4) + (fx === 1 ? 0 : fy === 1 ? 1 : fx === -1 ? 2 : 3))) return id;
        return 10 + (id - 1) * 3 + Math.floor(t * 5 + x * 7 + y * 3) % 3;
      },
      light: 7, fogDist: 11, flicker: 0.95 + 0.05 * Math.sin(t * 3),
      ambient: this.ambient, fogCol: this.fogCol,
      torch: s.gold ? [0.75, 0.66, 0.42] : [0.5, 0.6, 0.72],
      sprites,
    });
    // snow puffs on top
    if (this.fx.length) {
      const cam = { x: p.x, y: p.y, a: p.a, bob };
      for (const f of this.fx) {
        f.life -= rdt; f.x += f.vx * rdt; f.y += f.vy * rdt; f.h += f.vh * rdt; f.vh -= 3 * rdt;
        const pr = this.rc.project(cam, f.x, f.y, f.h);
        if (!pr || f.life <= 0) continue;
        ctx.globalAlpha = Math.min(1, f.life * 2); ctx.fillStyle = f.color;
        const r = Math.max(1.5, pr[2] * 0.025);
        ctx.fillRect(pr[0] - r / 2, pr[1] - r / 2, r, r);
      }
      ctx.globalAlpha = 1;
      this.fx = this.fx.filter((f) => f.life > 0);
    }
    // where each ember will land: a glowing ring on the floor
    if (this.embers.length) {
      const cam = { x: p.x, y: p.y, a: p.a, bob };
      for (const e of this.embers) {
        const pr = this.rc.project(cam, e.tx, e.ty, 0);
        if (!pr) continue;
        const k = Math.min(1, e.t / e.T), r = pr[2] * EMBER_R;
        ctx.save(); ctx.globalAlpha = 0.35 + 0.5 * k; ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2 + 2 * k;
        ctx.beginPath(); ctx.ellipse(pr[0], pr[1], r, r * 0.28, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
    }
    // an imp you can't see coming for you: a pulsing chevron on the side it's on
    if (s.state === 'playing') for (const q of this.imps) {
      if (q.gone || q.frozen || !q.hunting) continue;
      const dx = q.x - p.x, dy = q.y - p.y;
      if (Math.hypot(dx, dy) > 9) continue;
      const da = angDiff(Math.atan2(dy, dx) - p.a);
      if (Math.abs(da) < 0.58) continue;
      const right = da > 0, ex = right ? W - 16 : 16, ey = VIEW.y + VIEW.h / 2, dir = right ? 1 : -1;
      ctx.save(); ctx.globalAlpha = 0.5 + 0.4 * Math.sin(t * 9); ctx.fillStyle = '#fb923c';
      ctx.beginPath(); ctx.moveTo(ex + 7 * dir, ey); ctx.lineTo(ex - 5 * dir, ey - 11); ctx.lineTo(ex - 5 * dir, ey + 11); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    // the Warden's health, across the top of the view
    const boss = this.imps.find((q) => q.kind === 'boss' && !q.gone);
    if (boss) {
      const k = boss.hp / boss.maxHp;
      ctx.fillStyle = 'rgba(8,20,48,.75)'; ctx.fillRect(60, VIEW.y + 8, W - 120, 22);
      progressBar(ctx, 64, VIEW.y + 11, W - 128, 16, k, k > 0.3 ? '#f97316' : '#fde047', `🔥 THE EMBER WARDEN ${Math.ceil(boss.hp)}`);
    }
    if (this.power) {
      ctx.fillStyle = 'rgba(8,20,48,.75)'; ctx.fillRect(W / 2 - 80, VIEW.y + VIEW.h - 34, 160, 24);
      progressBar(ctx, 14, VIEW.y + VIEW.h - 31, 140, 18, this.powerT / POWER_T, '#67e8f9', POWER_NAMES[this.power].replace('!', ''));
    }
    if (this.inv > INVULN - 0.35) { ctx.fillStyle = `rgba(249,115,22,${(this.inv - (INVULN - 0.35)) * 0.9})`; ctx.fillRect(0, VIEW.y, W, VIEW.h); }
    // crosshair
    ctx.strokeStyle = 'rgba(224,242,254,.75)'; ctx.lineWidth = 2;
    const cx = W / 2, cy = VIEW.y + VIEW.h / 2 + bob;
    ctx.beginPath(); ctx.moveTo(cx - 10, cy); ctx.lineTo(cx - 4, cy); ctx.moveTo(cx + 4, cy); ctx.lineTo(cx + 10, cy); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy - 4); ctx.moveTo(cx, cy + 4); ctx.lineTo(cx, cy + 10); ctx.stroke();
    const charge = this.holdT >= CHARGE_FROM ? Math.min(1, this.holdT / CHARGE_T) : 0;
    if (charge > 0) { ctx.strokeStyle = charge >= 1 ? '#67e8f9' : 'rgba(103,232,249,.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 16, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2); ctx.stroke(); }
    drawBlaster(ctx, VIEW, { t, sway: bob * 1.5, kick: this.kick, charge, gold: s.gold, low: this.hurtT > 0 ? 1 : 0 });
    if (this.done === this.level && s.state === 'clear') this.drawLiftRide(ctx, (now - this.liftAt) / 1000);
    this.drawPanel(ctx, charge);
  }

  /** Between levels: the Iceman (golden if he's won it) cheering in the lift as it rises up the shaft. */
  drawLiftRide(ctx, k) {
    const s = this.s, a = clamp((k - 0.15) / 0.3, 0, 1);
    if (a <= 0) return;
    const { x, y, w, h } = VIEW, up = k * 260;
    ctx.save(); ctx.globalAlpha = a;
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const sky = ctx.createLinearGradient(0, y, 0, y + h); sky.addColorStop(0, '#0b2350'); sky.addColorStop(1, '#16386f');
    ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);
    // the shaft walls sliding down past him: rows of ice blocks either side, and lanterns
    for (const side of [0, 1]) {
      const sx = side ? x + w - 110 : x;
      ctx.fillStyle = '#3b6f94'; ctx.fillRect(sx, y, 110, h);
      for (let r = -1; r < 12; r++) {
        const ry = y + ((r * 48 + up) % (48 * 12)) - 48;
        for (let c = 0; c < 3; c++) {
          const bx = sx + c * 40 - (r % 2) * 20 + 2;
          ctx.fillStyle = ['#a5d8f3', '#94cdee', '#b9e3f7'][(r + c + 12) % 3]; ctx.fillRect(bx, ry + 2, 36, 44);
        }
        if (r % 4 === 0) {
          const lx = side ? sx + 14 : sx + 96, g = ctx.createRadialGradient(lx, ry + 24, 1, lx, ry + 24, 26);
          g.addColorStop(0, 'rgba(224,250,255,.95)'); g.addColorStop(1, 'rgba(103,232,249,0)'); ctx.fillStyle = g; ctx.fillRect(lx - 26, ry - 2, 52, 52);
        }
      }
    }
    // the lift: a platform with a rail, bars behind him
    const fy = y + h - 70;
    ctx.strokeStyle = 'rgba(186,230,253,.45)'; ctx.lineWidth = 4;
    for (let bx = x + 130; bx <= x + w - 130; bx += 28) { ctx.beginPath(); ctx.moveTo(bx, y + 70); ctx.lineTo(bx, fy); ctx.stroke(); }
    ctx.fillStyle = '#cbd5e1'; ctx.fillRect(x + 118, fy, w - 236, 14); ctx.fillStyle = '#64748b'; ctx.fillRect(x + 118, fy + 14, w - 236, 8);
    ctx.fillStyle = '#e2e8f0'; ctx.fillRect(x + 118, y + 62, w - 236, 10);
    // the Iceman, hopping and cheering, blaster held high
    const hop = Math.abs(Math.sin(k * 9)) * 16;
    drawIceman(ctx, { x: x + w / 2, y: fy - hop, k: 2.6, stage: 3, face: 1, mode: hop > 4 ? 'jump' : 'idle', phase: 0, t: k, slash: null, hurt: 0, blinkOut: false, heat: 0, land: hop < 4 ? 0.4 : 0 }, s.gold ? PAL.gold : PAL.ice, null);
    ctx.restore();
  }

  drawPanel(ctx, charge) {
    const s = this.s, p = this.p, t = this.t;
    // top bar: shield, imps left, the charge
    ctx.fillStyle = 'rgba(8,20,48,.92)'; ctx.fillRect(0, 0, W, VIEW.y);
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = '800 15px system-ui';
    ctx.fillStyle = '#bae6fd'; ctx.fillText('SHIELD', 14, 23);
    for (let i = 0; i < SHIELD; i++) {
      const x = 88 + i * 24, on = i < this.shield;
      ctx.fillStyle = on ? (this.shield === 1 ? (Math.sin(t * 10) > 0 ? '#f87171' : '#38bdf8') : '#38bdf8') : 'rgba(148,163,184,.3)';
      ctx.beginPath(); ctx.moveTo(x, 13); ctx.lineTo(x + 9, 17); ctx.lineTo(x + 9, 26); ctx.quadraticCurveTo(x, 34, x - 9 + 9, 34); ctx.quadraticCurveTo(x - 9, 30, x - 9, 26); ctx.lineTo(x - 9, 17); ctx.closePath(); ctx.fill();
    }
    progressBar(ctx, 170, 13, 120, 20, charge, charge >= 1 ? '#67e8f9' : '#38bdf8', charge >= 1 ? 'BOLT READY' : 'CHARGE');
    ctx.textAlign = 'right'; ctx.fillStyle = this.liftOpen ? '#86efac' : '#fdba74';
    ctx.fillText(this.liftOpen ? '⬆ LIFT OPEN' : `🔥 Imps ${this.impsLeft()} / ${this.impsTotal}`, W - 14, 23);

    // bottom panel
    ctx.fillStyle = '#0b1220'; ctx.fillRect(0, PANEL_Y, W, H - PANEL_Y);
    ctx.fillStyle = '#1e3a5f'; ctx.fillRect(0, PANEL_Y, W, 3);
    // the map: what you've seen, the lift, the last imps
    const size = MAP.s, ox = MAP.x, oy = MAP.y, cs = size / Math.max(this.gw, this.gh);
    ctx.fillStyle = '#020617'; ctx.fillRect(ox - 2, oy - 2, size + 4, size + 4);
    for (let y = 0; y < this.gh; y++) for (let x = 0; x < this.gw; x++) {
      if (!this.seen[y][x]) continue;
      ctx.fillStyle = this.map[y][x] ? '#5b8fc4' : '#16263f';
      ctx.fillRect(ox + x * cs, oy + y * cs, cs + 0.5, cs + 0.5);
    }
    for (const it of this.items) if (!it.got && it.kind === 'heart' && this.seen[Math.floor(it.y)][Math.floor(it.x)]) { ctx.fillStyle = '#38bdf8'; ctx.fillRect(ox + (it.x - 0.3) * cs, oy + (it.y - 0.3) * cs, cs * 0.6, cs * 0.6); }
    if (this.seen[this.exit.y][this.exit.x] || this.liftOpen) { ctx.fillStyle = this.liftOpen ? '#4ade80' : '#fb923c'; ctx.fillRect(ox + this.exit.x * cs + 1, oy + this.exit.y * cs + 1, cs - 2, cs - 2); }
    const last = this.impsLeft() <= LAST_IMPS || this.restless;
    for (const q of this.imps) {
      if (q.gone || q.frozen) continue;
      const vis = last || (Math.hypot(q.x - p.x, q.y - p.y) < SIGHT && canSee(this.map, p.x, p.y, q.x, q.y));
      if (!vis) continue;
      ctx.fillStyle = last && Math.sin(t * 8) > 0 ? '#fde047' : '#f97316';
      ctx.beginPath(); ctx.arc(ox + q.x * cs, oy + q.y * cs, Math.max(2, cs * 0.4), 0, 7); ctx.fill();
    }
    ctx.save(); ctx.translate(ox + p.x * cs, oy + p.y * cs); ctx.rotate(p.a);
    ctx.fillStyle = s.gold ? '#fbbf24' : '#f0f9ff'; ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-4, -3.5); ctx.lineTo(-4, 3.5); ctx.closePath(); ctx.fill();
    ctx.restore();
    // touch controls
    this.stick.draw(ctx);
    const held = [...this.fingers.values()].includes('fire') || s.input.isDown('action');
    const g = ctx.createRadialGradient(FIRE.x - 10, FIRE.y - 10, 4, FIRE.x, FIRE.y, FIRE.r);
    g.addColorStop(0, held ? '#a5f3fc' : '#7dd3fc'); g.addColorStop(1, held ? '#0e7490' : '#1d4ed8');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(FIRE.x, FIRE.y, FIRE.r, 0, 7); ctx.fill();
    if (charge > 0) { ctx.strokeStyle = '#ecfeff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(FIRE.x, FIRE.y, FIRE.r + 4, -Math.PI / 2, -Math.PI / 2 + charge * Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = '#f0f9ff'; ctx.textAlign = 'center'; ctx.font = '900 15px system-ui'; ctx.fillText('FIRE', FIRE.x, FIRE.y - 6);
    ctx.font = '700 10px system-ui'; ctx.fillStyle = 'rgba(240,249,255,.8)'; ctx.fillText('hold: bolt', FIRE.x, FIRE.y + 11);
  }
}
