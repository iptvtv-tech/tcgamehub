// ─────────────────────────────────────────────────────────────
//  EGGSPRESS 3D — game 17 (Zone 3 · Master)
//  Deliver one very loose egg, sitting in a shallow cup on your truck's roof,
//  across the hills to the farm. Real physics: hard landings crack the egg
//  (3 cracks = SPLAT), and if it falls off it's gone. Lose an egg and you
//  lose a life — you restart from the checkpoint flag with a fresh one.
//
//  Each delivery is a longer, harder road:
//    D1 rolling hills + rocky bumps   D2 ramps & jumps   D3 bouncy mushrooms
//    D4 low-gravity moon patches      D6 chasms to jump  D7 gusts of wind
//    D8 oil slicks (no grip)          … and the hills grow taller every time.
//  Every 5th delivery: ★ GOLDEN EGG RUN — 20 s, the egg can't break, grab the gold.
//  Golden character: the Golden Egg Truck (unlocked by the Frost Crown).
// ─────────────────────────────────────────────────────────────
import { runGame, roundRect, progressBar, clamp } from '../../assets/js/engine.js';
import { Store } from '../../assets/js/storage.js';
import * as S from './scene3d.js';

const W = 800, H = 450;
const STEP = 10;                 // terrain sample spacing (px)
const STEEP_RUN = 160, STEEP_REST = 100;   // the longest steep climb (grade over 0.45), and the easier stretch that follows it (px)
const CHASM_PAD = 1650;          // a chasm's pad starts this far before its lip: after a 350 px lead-in, 980 px of flat run-up, then the kicker
const WIND_SHELTER = [0.25, 0.45]; // a gust blowing down a slope fades from this grade and is gone by this one
const RAMP_GRADE = 1.2;          // the steepest a ramp's kicker may get, the hill under it included
const MOON_GRADE = 0.35;         // the steepest the road gets in a moon patch
const BEND = 0.1, BEND_ROUGH = 0.3;   // the most the road's grade turns from one 10 px sample to the next (rounds crests and dips), and on rocky bumps
const NOSE_TIP = 0.5, NOSE_RIGHT = 14;   // tipped further than this onto its nose, the truck is turned back (rad/s² per rad past it)
const MUSH_SPIN = 0.3;            // the share of the truck's spin a mushroom bounce leaves it (1 until the 6 Dec 2026 retune)
const SOFT_LANDING = 2.5;        // seconds after a mushroom bounce in which the first hard knock (the landing) cannot crack the egg
const RAMP_HILL = [-0.4, 0.3];   // the hill's grade allowed over the 400 px before a ramp's lip (steepest drop, steepest climb)
const PX_PER_M = 20;             // 20 px = 1 metre
const G = 980;                   // gravity (px/s²)
const TAU = Math.PI * 2;

// Truck
const M = 1, INERTIA = 1700;
const MOUNTS = [[-31, 10], [31, 10]];
const REST = 20, WR = 14, RAY = REST + WR;
const K_SPRING = 72, K_DAMP = 4.5;
const HULL = [[-45, -12], [45, -12], [-46, 10], [46, 10], [0, -13], [-17, -20], [17, -20], [-31, 32], [31, 32], [44, 0], [-44, 0], [42, -27], [22, -27]];

// Egg (long axis vertical)
const EA = 11.5, EB = 15;
const EGG_M = 1, EGG_I = EGG_M * (EA * EA + EB * EB) / 4;

// Cup + roof, in truck-local coords. Each segment: p0, p1, normal (towards the egg side)
const CUP = [
  { p0: [-15, -15.5], p1: [0, -15], n: null },
  { p0: [0, -15], p1: [15, -15.5], n: null },
  { p0: [-16, -20.25], p1: [-16, -14], n: [1, 0] },          // (to -20 until the 6 Dec 2026 retune: the egg sits right at
  { p0: [16, -14], p1: [16, -20.25], n: [-1, 0] },           //  the rim, and a hair deeper keeps a few more eggs)
  { p0: [-46, -12], p1: [-16, -12], n: [0, -1] },
  { p0: [16, -12], p1: [20, -12], n: [0, -1] },
  { p0: [20, -27], p1: [44, -27], n: [0, -1] },
  { p0: [20, -12], p1: [20, -27], n: [-1, 0] },
];
for (const c of CUP) {
  const dx = c.p1[0] - c.p0[0], dy = c.p1[1] - c.p0[1], L = Math.hypot(dx, dy);
  c.len = L; c.u = [dx / L, dy / L];
  if (!c.n) c.n = [dy / L, -dx / L];
}
const EGG_PTS = (() => {
  const pts = [];
  for (let i = 0; i < 18; i++) { const t = i / 18 * TAU, sn = Math.sin(t); pts.push([EA * Math.cos(t) * (sn < 0 ? 1 - 0.2 * -sn : 1), EB * sn]); }
  const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
  return pts.map(([x, y]) => [x, y - cy]);
})();

const THEMES = {
  meadow: { name: 'Meadow Hills', sky: ['#38bdf8', '#e0f2fe'], far: '#93c5fd', mid: '#4ade80', grass: '#22c55e', road: '#a16207', dirt: ['#92400e', '#451a03'], sun: '#fde047', tree: ['#15803d', '#713f12', '#166534'], fog: '#e0f2fe' },
  autumn: { name: 'Autumn Ridge', sky: ['#fb923c', '#fef3c7'], far: '#fca5a5', mid: '#f59e0b', grass: '#ea580c', road: '#78350f', dirt: ['#7c2d12', '#431407'], sun: '#fef9c3', tree: ['#dc2626', '#713f12', '#f59e0b'], fog: '#fde68a', weather: 'rain', wCol: 'rgba(180,200,255,0.55)' },
  sunset: { name: 'Sunset Valley', sky: ['#6d28d9', '#fb7185'], far: '#a78bfa', mid: '#be185d', grass: '#db2777', road: '#581c87', dirt: ['#6b21a8', '#2e1065'], sun: '#fde047', tree: ['#831843', '#3b0764', '#be185d'], fog: '#f9a8d4' },
  night: { name: 'Midnight Road', sky: ['#020617', '#1e3a8a'], far: '#1e293b', mid: '#0f766e', grass: '#14b8a6', road: '#134e4a', dirt: ['#115e59', '#042f2e'], sun: '#f8fafc', tree: ['#064e3b', '#022c22', '#0f766e'], fog: '#1e3a8a', stars: true, weather: 'snow', wCol: 'rgba(220,240,255,0.75)' },
  candy: { name: 'Candy Canyon', sky: ['#e879f9', '#fef08a'], far: '#f9a8d4', mid: '#fbbf24', grass: '#facc15', road: '#c2410c', dirt: ['#d97706', '#9a3412'], sun: '#fff', tree: ['#ec4899', '#9d174d', '#f472b6'], fog: '#fde68a' },
  moon: { name: 'Moon Dunes', sky: ['#0b0420', '#3b0764'], far: '#4c1d95', mid: '#6d28d9', grass: '#a78bfa', road: '#4c1d95', dirt: ['#4c1d95', '#1e1b4b'], sun: '#e9d5ff', tree: ['#581c87', '#2e1065', '#7e22ce'], fog: '#3b0764', stars: true, weather: 'dust', wCol: 'rgba(167,139,250,0.45)' },
  gold: { name: 'Golden Egg Run', sky: ['#f59e0b', '#fef9c3'], far: '#fcd34d', mid: '#fbbf24', grass: '#eab308', road: '#a16207', dirt: ['#b45309', '#78350f'], sun: '#fff', tree: ['#ca8a04', '#713f12', '#facc15'], fog: '#fef3c7' },
};
const THEME_ORDER = ['meadow', 'autumn', 'sunset', 'night', 'candy', 'moon'];

runGame({
  id: 'eggspress',
  detail: true,                      // offers the 🖥 Graphics HIGH / LOW switch
  width: W, height: H,
  lives: 3,
  comboWindow: 3,
  comboStep: 4,
  maxMultiplier: 5,
  bonusTime: 20,
  levelName: 'Delivery',
  clearText: 'DELIVERED!',
  levelClearPoints: (level, bonus) => (bonus ? 0 : level * 100),
  music: { bpm: 118, style: 'major', lead: 'triangle', arp: [0, 2, 1, 2, 0, 3, 1, 2] },
  // Portrait phones: the scene keeps its 800×450 shape and the space below
  // becomes a pedal deck (BRAKE | GAS), so thumbs come off the playfield.
  // (The deck is painted at the end of render() — the scene's dirt runs past
  //  the box, so def.drawBands would be buried under it.)
  extend: { maxH: 860, topShare: 0 },
  levelInfo(level, bonus) {
    if (bonus) return '★ GOLDEN EGG RUN! The egg can\'t break — grab all the gold you can in 20 seconds.';
    const notes = {
      1: 'Hold → (or the right side) to drive, ← to brake. In the air, → tips back and ← tips forward. Get the egg to the farm!',
      2: '🛫 Ramps! Land on both wheels or the egg cracks.',
      3: '🍄 Bouncy mushrooms launch you sky-high.',
      4: '🌙 Moon patches: low gravity — easy does it.',
      6: '🕳️ Chasms! Hit the ramp at speed to jump them.',
      7: '💨 Gusts of wind push the egg about.',
      8: '🛢️ Oil slicks — no grip on the black patches.',
    };
    return notes[level] || 'A longer road with taller hills. Steady hands!';
  },
  create: (shell) => new Eggspress(shell),
});

const cross = (ax, ay, bx, by) => ax * by - ay * bx;

class Eggspress {
  constructor(s) {
    this.s = s; this.t = 0;
    this.cam3 = new S.Cam(W, H);
    this.clouds = Array.from({ length: 10 }, () => ({ x: Math.random() * 3000, y: 20 + Math.random() * 110, s: 0.6 + Math.random() * 0.8 }));
    this.stars = Array.from({ length: 120 }, () => ({ x: Math.random() * W, y: Math.random() * H * 0.6, z: Math.random() }));
    this.dust = []; this.streaks = [];
    this.reset();
    this.startLevel(1, false);
  }
  reset() { this.coinsRun = 0; }

  // ── The road ───────────────────────────────────────────────
  startLevel(level, bonus) {
    const r = this.s.rng;
    this.level = level; this.bonus = bonus;
    // how hard the road is, 0 … 1: it rises quickly at first and gently later, full only on the last
    // delivery. (Until the 6 Dec 2026 retune it rose in even steps to full at delivery 14, and the late
    // deliveries were a wall; owner's choice, "ease it", Zone 3's band.)
    this.d = Math.sqrt(clamp((level - 1) / 18, 0, 1));
    this.themeKey = bonus ? 'gold' : THEME_ORDER[(level - 1) % THEME_ORDER.length];
    this.goalX = bonus ? 1e9 : (380 + level * 55) * PX_PER_M;
    this.checkX = this.goalX * 0.5; this.respawnX = 60; this.flagged = false; this.flagPad = null;
    this.X0 = -1600; this.Hs = []; this.hills = []; this.genX = this.X0; this.hill = undefined; this.grade = 0; this.steepRun = 0; this.steepRest = 0;
    this.f = [r.range(0.0022, 0.003), r.range(0.0055, 0.0068), r.range(0.012, 0.015), r.range(0.0008, 0.0011)];
    this.p = [r.range(0, TAU), r.range(0, TAU), r.range(0, TAU), r.range(0, TAU)];
    this.coins = []; this.mushrooms = []; this.lowG = []; this.bumps = []; this.ramps = []; this.gaps = []; this.winds = []; this.oils = []; this.props = [];
    const L = level, B = bonus;
    this.next = {
      bump: 40 * PX_PER_M, ramp: (B ? 30 : L >= 2 ? 90 : 1e9) * PX_PER_M, mush: (B ? 60 : L >= 3 ? 140 : 1e9) * PX_PER_M,
      lowG: (L >= 4 && !B ? 160 : 1e9) * PX_PER_M, gap: (L >= 6 && !B ? 120 : 1e9) * PX_PER_M,
      wind: (L >= 7 && !B ? 100 : 1e9) * PX_PER_M, oil: (L >= 8 && !B ? 80 : 1e9) * PX_PER_M, coin: 500, prop: this.X0, fence: 200,
    };
    this.maxX = 0; this.distPaid = 0; this.time = 0; this.cracksLevel = 0; this.livesAtStart = this.s.lives; this.delivered = false;
    // weather particles: rain streaks, snowflakes, or moon-dust motes
    const wType = THEMES[this.themeKey]?.weather;
    this.wxParticles = !wType ? [] : Array.from({ length: wType === 'snow' ? 55 : wType === 'dust' ? 40 : 80 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: wType === 'rain' ? -1 - Math.random() * 1.5 : wType === 'dust' ? (-0.3 + Math.random() * 0.6) * 40 : (Math.random() - 0.5) * 15,
      vy: wType === 'rain' ? 500 + Math.random() * 300 : wType === 'snow' ? 40 + Math.random() * 40 : 15 + Math.random() * 25,
      r: wType === 'snow' ? 1.5 + Math.random() * 2 : wType === 'dust' ? 1 + Math.random() * 1.5 : 0,
      len: wType === 'rain' ? 8 + Math.random() * 10 : 0,
      phase: Math.random() * Math.PI * 2,
    }));
    this.ensure(3000);
    this.spawn(60);
  }

  ensure(x) { while (this.genX < x + 2600) this.genChunk(); }

  placeFeatures(upto) {
    const r = this.s.rng, n = this.next, d = this.d, B = this.bonus;
    const clear = (x, pad) => !this.ramps.some((q) => Math.abs(q.x - x) < pad) && !this.gaps.some((q) => x > q.x0 - pad - 400 && x < q.x1 + pad) && !this.bumps.some((q) => x > q.x0 - pad && x < q.x1 + pad);
    while (n.bump < upto) {
      // (6 Dec 2026 retune: softer and fewer late on; they were up to k 1.3 and 1400 … 2400 px apart)
      if (n.bump < this.goalX - 600) this.bumps.push({ x0: n.bump, x1: n.bump + r.range(360, 560 + d * 300), k: 0.75 + d * 0.2 });
      n.bump += r.range(2600 - d * 600, 4200 - d * 900) * (this.level === 1 ? 1.4 : 1);
    }
    while (n.gap < upto) {
      // a chasm: a launch ramp, then a gap you have to clear. (It lies 500 px past the spot drawn
      // for it: that leaves room for its long flat run-up on road that is not laid yet.)
      const x = n.gap + 500;
      if (!this.ramps.some((q) => q.x > x - CHASM_PAD - 300 && q.x < x + 1400) && !this.gaps.some((q) => Math.abs(q.x0 - x) < 2000) && x < this.goalX - 1900 && Math.abs(x - this.checkX) > 1700) {
        const w = 90 + d * 25 + r.range(0, 15);                         // (90 + 45d, kicker 60 + 25d until the 6 Dec 2026 retune)
        this.ramps.push({ x, h: 60 + d * 12, gap: true, w });
        this.gaps.push({ x0: x, x1: x + w });
        // A chasm's run-up, jump and landing (the calm ground of baseHeight) carry nothing else: no
        // gust (in the air nothing holds the egg down, and a headwind in the run-up pushes it off the
        // back), no oil and no moon patch (too little grip to get up to speed), and no mushroom (see
        // genChunk). From delivery 11 on those made chasms that could not be jumped with the egg.
        // Found by the benchmark, 17 Nov 2026.
        const off = (z) => z.x1 <= x - CHASM_PAD || z.x0 >= x + w + 760;
        this.winds = this.winds.filter(off); this.oils = this.oils.filter(off); this.lowG = this.lowG.filter(off);
      }
      n.gap += r.range(3400 + d * 800, 5000 + d * 900);          // fewer as the road gets harder (3600 - 900d … 5200 - 1200d, more, until the 6 Dec 2026 retune)
    }
    while (n.ramp < upto) {
      if (!this.bumps.some((b) => n.ramp > b.x0 - 300 && n.ramp < b.x1 + 400) && !this.ramps.some((q) => q.gap && n.ramp > q.x - CHASM_PAD - 300 && n.ramp < q.x + q.w + 900) && n.ramp < this.goalX - 800 && (B || Math.abs(n.ramp - this.checkX) > 600) && !this.lowG.some((z) => n.ramp > z.x0 - 500 && n.ramp < z.x1 + 300)) this.ramps.push({ x: n.ramp, h: 65 + d * 40 });   // (65 + 60d until the 6 Dec 2026 retune)
      n.ramp += B ? r.range(1100, 1500) : r.range(2400 - d * 900, 3800 - d * 1500);
    }
    // nothing lies on a chasm's pad, or where you restart at the checkpoint flag (a gust, a moon patch
    // or the foot of a ramp there cost the fresh egg before you could move)
    const atChasm = (z) => this.ramps.some((q) => q.gap && z.x1 > q.x - CHASM_PAD && z.x0 < q.x + q.w + 760) || (!B && z.x1 > this.checkX - 300 && z.x0 < this.checkX + 500);
    // (moon patches thin out as the road gets harder: 4000 … 6500 px apart everywhere until the 6 Dec
    // 2026 retune, when low gravity on the late, steep hills cost the most eggs of anything)
    // and no gust blows over a moon patch (6 Dec 2026: in low gravity a gust lifted the egg out of the
    // cup however the truck was driven; the late roads lost more eggs there than anywhere)
    const overlaps = (a, list) => list.some((z) => a.x1 > z.x0 - 200 && a.x0 < z.x1 + 200);
    // nor does a ramp stand in or just before one (a jump in low gravity was a flight no egg stayed in for)
    const nearRamp = (z) => this.ramps.some((q) => !q.gap && q.x > z.x0 - 500 && q.x < z.x1 + 300);
    while (n.lowG < upto) { const z = { x0: n.lowG, x1: n.lowG + r.range(700, 1100) }; if (!atChasm(z) && !overlaps(z, this.winds) && !nearRamp(z)) this.lowG.push(z); n.lowG += r.range(4000, 6500); }
    while (n.wind < upto) {
      const w = { x0: n.wind, x1: n.wind + r.range(600, 1000), f: r.pick([-1, 1]) * (260 + d * 160) };
      if (!atChasm(w) && !overlaps(w, this.lowG)) this.winds.push(w);
      n.wind += r.range(2600, 4200);
    }
    while (n.oil < upto) {
      // oil only on flat or downhill road — an oily climb would be impossible
      const x = n.oil, len = r.range(160, 260), up = (this.baseHeight(x + len) - this.baseHeight(x)) / len;
      if (clear(x, 200) && up > -0.08 && !atChasm({ x0: x, x1: x + len })) this.oils.push({ x0: x, x1: x + len });
      n.oil += r.range(1600, 2800);
    }
  }

  /** The hills as they roll on their own: no pads, bumps, ramps or farm yard. */
  wild(x) {
    const f = this.f, p = this.p, m = x / PX_PER_M, d = this.d;
    // (6 Dec 2026 retune: the hills top out at 150 px, were 180, and the late sharp swell is a third
    // lower. That swell also reached the start line, which the rest of the hills leave flat: from
    // delivery 8 a truck could start in a dip below a long climb at the steepest grade.)
    const amp = Math.min(150, 50 + d * 100 + m * 0.05), rise = clamp((x - 200) / 400, 0, 1);
    let y = 300 + rise * (amp * Math.sin(x * f[0] + p[0]) + amp * 0.45 * Math.sin(x * f[1] + p[1])
      + amp * 0.2 * clamp((m - 20) / 100, 0, 1) * Math.sin(x * f[2] + p[2]) + amp * 0.9 * Math.sin(x * f[3] + p[3]));
    if (d > 0.5) y += rise * (d - 0.5) * 2 * amp * 0.3 * Math.sin(x * 0.009 + p[2]) ** 3;
    return y;
  }

  /** Everything that stands on a flat pad: the ramps, the chasms and the checkpoint flag. (You
   *  restart at the flag with a fresh egg, standing still. On a steep slope the egg rolled straight
   *  out of its cup: on 1 road in 4 if you did nothing, on 1 in 25 whatever you did, so every restart
   *  lost another life. Found by the benchmark, 17 Nov 2026.) */
  pads() { return this.bonus ? this.ramps : [...this.ramps, (this.flagPad ??= { x: this.checkX, flag: true })]; }

  /** How much of the flat pad of ramp, chasm or flag rp the road at x has (0 none … 1 on the pad itself). */
  padOf(rp, x) {
    const u = x - rp.x;
    if (rp.flag) return clamp(Math.min((u + 600) / 400, (700 - u) / 300), 0, 1);
    return rp.gap ? clamp(Math.min((u + CHASM_PAD) / 350, (rp.w + 760 - u) / 300), 0, 1)
      : this.bonus ? 0 : clamp(Math.min((u + 1120) / 700, (620 - u) / 340), 0, 1);
  }

  baseHeight(x, withRamps = true) {
    let y = this.wild(x), calm = 0;
    // Flat ground (a "pad") for a long run-up before each chasm and after its landing, and for each
    // ramp from 420 px before its lip to the end of its landing slope. The pad lies at the height
    // the hills have where it begins, so the road eases onto it instead of diving or climbing to it.
    // (Ramps had no pad: on a climb, or at the foot of a steep drop, a ramp was a wall no driving
    // got the egg over; about half the roads from delivery 11 had one. And the chasms' pads left
    // the taller late-delivery hills in, so from delivery 9 a run-up was not flat, and from
    // delivery 11 most chasms could not be jumped at all; their run-up was also 500 px shorter,
    // too short for the widest chasms after a slow climb. Found by the benchmark, 17 Nov 2026.)
    for (const rp of this.pads()) {
      const c = this.padOf(rp, x);
      if (!c) continue;
      rp.level ??= this.wild(rp.x - (rp.flag ? 600 : rp.gap ? CHASM_PAD : 1120));
      y += (rp.level - y) * c;
      calm = Math.max(calm, c);
    }
    for (const b of this.bumps) if (x > b.x0 && x < b.x1) {
      const w = Math.sin((x - b.x0) / (b.x1 - b.x0) * Math.PI) * b.k * (1 - calm);
      y += w * (5 * Math.sin(x * 0.085) + 3 * Math.sin(x * 0.19 + 1) + 2 * Math.sin(x * 0.31));
    }
    // flatten the farm yard at the end of the road
    const g = x - (this.goalX - 300);
    if (g > 0) y = y * Math.max(0, 1 - g / 300) + this.yardY * Math.min(1, g / 300);
    return withRamps ? y + this.rampLift(x) : y;
  }

  /** How far the ramps and chasm kickers raise the road at x (negative = up). */
  rampLift(x) {
    let y = 0;
    for (const rp of this.ramps) {
      const u = x - rp.x;
      if (rp.gap) {
        // chasm: a kicker that launches you up, the gap, then a landing slope on the far side
        if (u > -320 && u <= 0) y -= rp.h * ((u + 320) / 320) ** 1.7;
        else if (u > rp.w && u <= rp.w + 380) y -= rp.h * 0.8 * (0.5 + 0.5 * Math.cos((u - rp.w) / 380 * Math.PI));
      } else if (u > -200 && u <= 0) y -= rp.h * ((u + 200) / 200) ** 2;          // the kicker
      else if (u > 0 && u <= 280) y -= rp.h * (0.5 + 0.5 * Math.cos(u / 280 * Math.PI));   // a landing slope: jump it fast, or roll down it slowly
    }
    return y;
  }

  /** The hills without the ramps, laid a little ahead of the road itself (so a ramp can be fitted to
   *  the hill under it before its first sample is laid). */
  genHills(upto) {
    const maxD = Math.min(0.62, 0.6 + this.d * 0.18) * STEP;
    for (let x = this.X0 + this.hills.length * STEP; x < upto; x += STEP) {
      let h = this.baseHeight(x, false);
      if (this.hill !== undefined) {
        // (in and just before a moon patch the road is gentler: low gravity on the steepest climbs
        // floated the egg out of the cup whatever the driving, 6 Dec 2026)
        const md = this.lowG.some((z) => x > z.x0 - 150 && x < z.x1 + 50) ? MOON_GRADE * STEP : maxD;
        h = clamp(h, this.hill - md, this.hill + md);
        // Crests and dips are rounded: the grade turns by at most BEND every sample (BEND_ROUGH on the
        // rocky bumps, which are meant to be rough). (Until the 6 Dec 2026 retune a climb at the steepest
        // grade could tip straight into an equally steep drop, a knife-edge crest that threw the truck, or
        // a V that it slammed into; the late roads were full of them.)
        const bend = this.bumps.some((q) => x > q.x0 && x < q.x1) ? BEND_ROUGH : BEND;
        h = clamp(h, this.hill + (this.grade - bend) * STEP, this.hill + (this.grade + bend) * STEP);
        // on a pad the road is level, at whatever height it has got to (a steep hill before the pad
        // is eased off, so the road can still be on its way to the planned height when it arrives)
        if (this.pads().some((rp) => this.padOf(rp, x) >= 1)) h = this.hill;
        // A climb may only stay steep for so long: after STEEP_RUN px at a grade over 0.45 the road
        // eases off for STEEP_REST px before it may rear up again. (Climbs at the cap that ran on for
        // 300–440 px could be driven with the egg only by near-perfect feathering of the gas; found
        // by the benchmark, 17 Nov 2026.)
        if (this.steepRest > 0) { h = Math.max(h, this.hill - 0.2 * STEP); this.steepRest -= STEP; this.steepRun = 0; }
        else if (this.hill - h > 0.45 * STEP) { this.steepRun = (this.steepRun || 0) + STEP; if (this.steepRun >= STEEP_RUN) this.steepRest = STEEP_REST; }
        else this.steepRun = 0;
      }
      this.grade = this.hill === undefined ? 0 : (h - this.hill) / STEP;
      this.hill = h;
      this.hills.push(h);
    }
  }

  /** Ramps stand on a level pad (see baseHeight and genHills). As a last check on the road as built:
   *  a ramp whose hill is still steep (outside RAMP_HILL) in the 400 px before its lip is taken
   *  out, and a gentle leftover slope lowers the kicker, so that kicker and hill together never get
   *  steeper than RAMP_GRADE. */
  fitRamps(upto) {
    const at = (x) => this.hills[clamp(Math.round((x - this.X0) / STEP), 0, this.hills.length - 1)];
    const grade = (x) => (at(x - STEP) - at(x)) / STEP;                         // the hill's own grade (+ = climbing)
    const fits = (rp) => {
      for (let u = -400; u <= 0; u += STEP) { const k = grade(rp.x + u); if (k < RAMP_HILL[0] || k > RAMP_HILL[1]) return false; }
      return true;
    };
    if (!this.bonus) this.ramps = this.ramps.filter((rp) => rp.gap || rp.fit || rp.x > upto || fits(rp));
    for (const rp of this.ramps) {
      if (rp.gap || rp.fit || rp.x > upto) continue;
      rp.fit = true;
      // the kicker's grade at u is (2h/200)·(u+200)/200
      for (let u = -190; u <= 0; u += STEP) rp.h = Math.min(rp.h, Math.max(0, RAMP_GRADE - Math.max(0, grade(rp.x + u))) * 100 * 200 / (u + 200));
    }
  }

  /** Oil lies only where the road as built is flat or runs downhill. (It was placed by the plan of
   *  the hills, but a steep hill is eased off as it is built and can still be climbing where the plan
   *  had levelled out: an oil patch on a climb is a wall, no grip at all. Found 19 Nov 2026.) */
  fitOils(upto) {
    const at = (x) => this.hills[clamp(Math.round((x - this.X0) / STEP), 0, this.hills.length - 1)] + this.rampLift(x);   // (a ramp's kicker is a climb too)
    this.oils = this.oils.filter((z) => {
      if (z.fit || z.x1 + 30 > upto) return true;
      z.fit = true;
      for (let x = z.x0 - 30; x <= z.x1 + 30; x += STEP) if ((at(x - STEP) - at(x)) / STEP > 0.1) return false;
      return true;
    });
  }

  genChunk() {
    const r = this.s.rng, a = this.genX, b = a + 2000;
    this.placeFeatures(b + 1500);
    if (this.yardY === undefined || this.genX === this.X0) this.yardY = 300;
    const Hs = this.Hs;
    // The hills are clamped to a steepest grade, then the ramps are added on top as designed.
    // (Clamping the ramps too squashed each kicker, and the missing height came back as one
    // sudden step at the lip — a wall up to 233 px high. And from delivery 8 the grade cap rose to
    // 0.70–0.78, steeper than any driving can keep the egg in the cup on: it slides over the back
    // past about 0.65. Both found by the benchmark, 30 Oct 2026.)
    this.genHills(b + 300);
    this.fitRamps(b + 200);
    this.fitOils(b + 250);
    for (let x = a; x < b; x += STEP) {
      const h = this.hills[Math.round((x - this.X0) / STEP)];
      let y = h + this.rampLift(x);
      if (this.gaps.some((gp) => x >= gp.x0 && x < gp.x1)) y = 3000;      // the chasm
      Hs.push(y);
    }
    this.genX = b;
    // coins
    const n = this.next;
    while (n.coin < b - 300) {
      const count = this.bonus ? r.int(6, 9) : r.int(4, 7);
      const air = this.ramps.find((rp) => n.coin > rp.x - 20 && n.coin < rp.x + 300);
      for (let k = 0; k < count; k++) {
        const cx = n.coin + k * 52, arc = Math.sin(k / Math.max(1, count - 1) * Math.PI);
        const gy = this.ground(cx); if (gy > 1500) continue;
        const lift = air ? 110 + arc * 60 : 48 + arc * 34;
        this.coins.push({ x: cx, y: gy - lift, got: false, spin: r.range(0, TAU) });
      }
      n.coin = (air ? air.x + 420 : n.coin) + (this.bonus ? r.range(300, 520) : r.range(650, 1050));
    }
    // (no mushroom in or just before a moon patch or, from 6 Dec 2026, a gust: the bounce is a long flight
    // with the egg loose, and the wind blew it out of the cup however the truck was flown)
    while (n.mush < b - 300) {
      const x = n.mush;
      if (!this.ramps.some((rp) => Math.abs(rp.x - x) < 500) && !this.gaps.some((q) => x > q.x0 - CHASM_PAD && x < q.x1 + 760) && (this.bonus || Math.abs(x - this.checkX) > 400) && !this.lowG.some((z) => x > z.x0 - 250 && x < z.x1) && !this.winds.some((z) => x > z.x0 - 250 && x < z.x1) && !this.bumps.some((q) => x > q.x0 - 100 && x < q.x1 + 100) && Math.abs(this.slope(x)) < (this.bonus ? 0.35 : 0.15) && x < this.goalX - 600) this.mushrooms.push({ x, cd: 0 });   // (on slopes up to 0.35 until the 6 Dec 2026 retune)
      n.mush += this.bonus ? r.range(900, 1400) : r.range(1400 + this.d * 500, 2400 + this.d * 800);     // fewer late (1400 … 2400 everywhere until the 6 Dec 2026 retune)
    }
    // scenery: trees and rocks behind the road, posts and tufts in front
    while (n.prop < b) {
      const x = n.prop;
      if (this.ground(x) < 1500) this.props.push({ x, z: r.range(S.RW + 60, 520), kind: r.chance(0.55) ? 'pine' : r.chance(0.7) ? 'oak' : 'rock', s: r.range(0.8, 1.4), c: r.int(0, 2) });
      if (r.chance(0.25) && this.ground(x) < 1500) this.props.push({ x: x + 40, z: -S.RW - r.range(30, 70), kind: r.chance(0.5) ? 'rock' : 'pine', s: r.range(0.5, 0.8), c: r.int(0, 2) });
      n.prop += r.range(70, 170);
    }
    while (n.fence < b) {
      const x = n.fence;
      if (this.ground(x) < 1500 && !this.gaps.some((gp) => x > gp.x0 - 80 && x < gp.x1 + 60) && x < this.goalX - 200)
        this.props.push({ x, z: S.RW + 22, kind: 'fence', s: 0.95, c: 0 });
      n.fence += 90;
    }
    const behind = (this.car?.x ?? 0) - 3000;
    this.coins = this.coins.filter((c) => c.x > behind);
    this.props = this.props.filter((c) => c.x > behind - 600);
  }

  ground(x) {
    const i = (x - this.X0) / STEP, a = Math.floor(i);
    if (a < 0) return this.Hs[0];
    if (a >= this.Hs.length - 1) return this.Hs[this.Hs.length - 1];
    const k = i - a;
    return this.Hs[a] * (1 - k) + this.Hs[a + 1] * k;
  }
  slope(x) { return (this.ground(x + 6) - this.ground(x - 6)) / 12; }
  normal(x) { const d = clamp(this.slope(x), -8, 8), l = Math.hypot(d, 1); return [d / l, -1 / l]; }
  gravity(x) { return this.lowG.some((z) => x > z.x0 && x < z.x1) ? G * 0.42 : G; }
  windAt(x) {
    const w = this.winds.find((z) => x > z.x0 && x < z.x1);
    if (!w) return 0;
    // A hillside gives shelter: a gust blowing down a slope dies away as the slope steepens (from
    // grade 0.25, gone by 0.45). A headwind on a steep climb, or a tailwind on a steep drop, pushed
    // the egg out of its cup whatever the driving: about half of those spots had no way through.
    // Found by the benchmark, 17 Nov 2026.
    const fall = (this.ground(x + 40) - this.ground(x - 40)) / 80;             // + = the road drops ahead
    const shelter = clamp(((w.f < 0 ? -fall : fall) - WIND_SHELTER[0]) / (WIND_SHELTER[1] - WIND_SHELTER[0]), 0, 1);
    return w.f * (1 - shelter) * Math.sin(Math.min(1, (x - w.x0) / 200, (w.x1 - x) / 200) * Math.PI / 2);
  }
  oily(x) { return this.oils.some((z) => x > z.x0 && x < z.x1); }
  get T() { return THEMES[this.themeKey]; }

  spawn(x) {
    while (this.ground(x) > 1500) x -= 40;
    const a = Math.atan(this.slope(x));
    this.car = { x, y: this.ground(x) - 30, vx: 0, vy: 0, a, w: 0, wheels: MOUNTS.map(() => ({ x: 0, y: 0, rot: 0, on: false })), air: 0, launched: false, overGap: false };
    const [ox, oy] = this.toWorld(0, -17 - EB);
    this.egg = { x: ox, y: oy, vx: 0, vy: 0, a, w: 0, cracks: 0, alive: true, crackCd: 0, splat: null, crackSeeds: [] };
    this.stuckT = 0;
    this.cam = this.cam || { x: 0, y: 0 };
    this.cam.x = x + 120; this.cam.y = this.car.y - 110;
    this.updateWheels();
  }
  updateWheels() {
    const c = this.car, dx = -Math.sin(c.a), dy = Math.cos(c.a);
    MOUNTS.forEach(([lx, ly], i) => { const [mx, my] = this.toWorld(lx, ly); c.wheels[i].x = mx + dx * REST; c.wheels[i].y = my + dy * REST; });
  }
  toWorld(lx, ly, c = this.car) { const cs = Math.cos(c.a), sn = Math.sin(c.a); return [c.x + lx * cs - ly * sn, c.y + lx * sn + ly * cs]; }
  toLocal(wx, wy, c = this.car) { const cs = Math.cos(c.a), sn = Math.sin(c.a), dx = wx - c.x, dy = wy - c.y; return [dx * cs + dy * sn, -dx * sn + dy * cs]; }

  // ── Input ──────────────────────────────────────────────────
  throttle() {
    if (this.delivered) return -0.4;
    const i = this.s.input;
    let th = 0;
    if (i.isDown('right') || i.isDown('up') || i.isDown('action')) th += 1;
    if (i.isDown('left') || i.isDown('down')) th -= 1;
    if (i.pointers?.size) { for (const p of i.pointers.values()) th += p.x > W * 0.45 ? 1 : -1; }
    else if (i.pointer.down) th += i.pointer.x > W * 0.45 ? 1 : -1;
    return clamp(th, -1, 1);
  }

  onLifeLost() { this.spawn(this.respawnX); this.dust = []; }
  idle(dt) { this.t += dt; this.tickDust(dt); if (this.egg?.splat) this.egg.splat.t += dt; }

  // ── Physics ────────────────────────────────────────────────
  update(dt) {
    const s = this.s, L = this.level;
    this.t += dt; this.time += dt;
    const th = this.throttle();
    const sub = 2, h = dt / sub;
    for (let k = 0; k < sub; k++) {
      this.stepCar(h, th);
      if (this.bonus) this.glueEgg(); else if (this.stepEgg(h)) return;
    }
    const c = this.car;

    // camera: a little ahead of the truck and above it
    const lookX = clamp(c.vx * 0.3, -50, 160);
    this.cam.x += (c.x + 120 + lookX - this.cam.x) * Math.min(1, dt * 4);
    this.cam.y += (Math.min(c.y, 1400) - 110 - this.cam.y) * Math.min(1, dt * 3.5);
    this.ensure(c.x);

    // fell into a chasm
    const gp = this.gaps.find((q) => c.x > q.x0 - 30 && c.x < q.x1 + 30);
    if (gp) { c.overGap = true; if (c.y > this.ground(gp.x0 - 15) + 200 && this.egg.alive && !this.bonus) { s.fx.text(W / 2, H * 0.3, 'INTO THE CHASM!', { color: '#fca5a5', size: 28 }); this.breakEgg(this.egg.x, this.egg.y, true); return; } }
    else if (c.overGap) {
      c.overGap = false;
      if (this.egg.alive && !this.bonus && c.wheels.some((w) => w.on)) { s.award(300 * L, W / 2, H * 0.28, { chain: true, color: '#a5f3fc', size: 22 }); s.fx.text(W / 2, H * 0.2, 'CHASM JUMPED!', { color: '#a5f3fc', size: 26 }); s.sound.play('golden'); s.unlock('gap'); }
    }

    // distance points, checkpoint and the farm
    if (c.x > this.maxX) this.maxX = c.x;
    while (this.maxX - this.distPaid >= 10 * PX_PER_M) { this.distPaid += 10 * PX_PER_M; s.award(10 * L); }
    if (!this.bonus && !this.flagged && c.x >= this.checkX) {
      this.flagged = true; this.respawnX = this.checkX + 20;
      s.fx.text(W / 2, H * 0.24, '🚩 CHECKPOINT', { color: '#fff', size: 26, life: 1.2 }); s.sound.play('go');
    }
    if (!this.bonus && !this.delivered && c.x >= this.goalX && this.egg.alive) this.deliver();

    // coins
    for (const cn of this.coins) {
      if (cn.got || Math.abs(cn.x - c.x) > 90) continue;
      const near = (cn.x - c.x) ** 2 + (cn.y - (c.y - 10)) ** 2 < 48 ** 2 || (cn.x - this.egg.x) ** 2 + (cn.y - this.egg.y) ** 2 < 28 ** 2;
      if (!near) continue;
      cn.got = true; this.coinsRun++;
      const [sx, sy] = this.scr(cn.x, cn.y);
      s.award((this.bonus ? 30 : 20) * L, sx, sy - 18, { chain: true, color: '#fde047', size: 18 });
      s.sound.play('coin', s.comboCount);
      s.fx.burst(sx, sy, { colors: ['#fde047', '#fff7ae'], count: 10, speed: 140, life: 0.4 });
      if (this.coinsRun >= 50) s.unlock('coins50');
    }

    // mushrooms
    for (const m of this.mushrooms) {
      m.cd = Math.max(0, m.cd - dt); m.squash = Math.max(0, (m.squash || 0) - dt * 4);
      if (m.cd > 0) continue;
      if (c.wheels.some((wh) => wh.on && Math.abs(wh.x - m.x) < 26)) {
        m.cd = 1.2; m.squash = 1;
        this.mushBounce(); c.launched = true;
        s.sound.play('bounce', 8); s.sound.tone({ freq: 200, to: 900, dur: 0.25, type: 'sine', vol: 0.15 });
        const [sx, sy] = this.scr(m.x, this.ground(m.x) - 40);
        s.fx.text(sx, sy - 40, 'BOING!', { color: '#fb7185', size: 26 });
        s.fx.burst(sx, sy, { colors: ['#fb7185', '#fff'], count: 18, speed: 200 });
      }
    }

    // stuck on the roof → the egg's done for
    const upside = Math.cos(c.a) < -0.2;
    this.stuckT = upside && Math.hypot(c.vx, c.vy) < 60 ? this.stuckT + dt : 0;
    if (this.stuckT > 1.5 && this.egg.alive && !this.bonus) { this.breakEgg(this.egg.x, this.egg.y + EB); return; }

    // wind streaks
    const wnd = this.windAt(c.x);
    if (wnd && Math.random() < 0.6) this.streaks.push({ x: this.cam.x + (wnd > 0 ? -500 : 500) + Math.random() * 100, y: this.cam.y - 150 + Math.random() * 260, z: -200 + Math.random() * 500, vx: wnd * 2.4, life: 1.2 });
    for (const st of this.streaks) { st.x += st.vx * dt; st.life -= dt; }
    this.streaks = this.streaks.filter((st) => st.life > 0);

    this.egg.crackCd = Math.max(0, this.egg.crackCd - dt);
    this.tickDust(dt);

    // weather particle update
    const wType = THEMES[this.themeKey]?.weather;
    if (wType && this.wxParticles) {
      const windNudge = this.windAt(this.car.x) * 0.012;
      for (const p of this.wxParticles) {
        p.x += (p.vx + windNudge) * dt;
        p.y += p.vy * dt;
        if (wType === 'snow') { p.x += Math.sin(this.t * 1.5 + p.phase) * 18 * dt; }
        if (p.y > H + 10) { p.y = -10; p.x = Math.random() * W; }
        if (p.x < -10) p.x = W + 10;
        if (p.x > W + 10) p.x = -10;
      }
    }
  }

  stepCar(dt, th) {
    const c = this.car, s = this.s;
    const g = this.gravity(c.x);
    let fx = 0, fy = M * g, tq = 0;
    const cs = Math.cos(c.a), sn = Math.sin(c.a), dx = -sn, dy = cs;
    let onCount = 0;
    const springTq = [], vmax = 560;
    fx += this.windAt(c.x) * 0.12;

    MOUNTS.forEach(([lx, ly], i) => {
      const [mx, my] = this.toWorld(lx, ly);
      const rx = mx - c.x, ry = my - c.y;
      const vmx = c.vx - c.w * ry, vmy = c.vy + c.w * rx;
      const wh = c.wheels[i];
      const below = (t) => my + dy * t >= this.ground(mx + dx * t);
      let t = RAY;
      wh.on = false;
      if (below(RAY)) {
        let lo = 0, hi = RAY;
        if (below(0)) hi = 0;
        else for (let it = 0; it < 12; it++) { const mid = (lo + hi) / 2; if (below(mid)) hi = mid; else lo = mid; }
        t = hi; wh.on = true; onCount++;
        const comp = RAY - t;
        const Fs = Math.max(0, (g / G) * (K_SPRING * comp + K_DAMP * (vmx * dx + vmy * dy)));
        let Fx = -dx * Fs, Fy = -dy * Fs;
        const px = mx + dx * t, py = my + dy * t;
        const sl = clamp(this.slope(px), -6, 6), tl = Math.hypot(1, sl), tx = 1 / tl, ty = sl / tl;
        const vt = vmx * tx + vmy * ty;
        let F;
        if (th > 0) F = 540 * th * Math.max(0, 1 - vt / vmax);
        else if (th < 0) F = vt > 25 ? -430 * -th : -260 * -th * Math.max(0, 1 + vt / 180);
        else F = -Math.sign(vt) * Math.min(45, Math.abs(vt) * 2);
        const lim = (1.25 * Fs + 40) * (this.oily(px) ? 0.2 : 1);
        F = clamp(F, -lim, lim);
        Fx += tx * F; Fy += ty * F;
        const arx = px - c.x, ary = py - c.y;
        fx += Fx; fy += Fy;
        springTq.push(cross(rx, ry, -dx * Fs, -dy * Fs)); tq += 0.5 * cross(arx, ary, tx * F, ty * F);
        wh.vt = vt;
        if (th !== 0 && Math.random() < 0.35 * Math.abs(th) && Math.abs(vt) > 40) this.puff(px, py - 3, th, this.oily(px));
      }
      const ext = Math.min(REST, t - WR);
      wh.x = mx + dx * ext; wh.y = my + dy * ext;
      wh.rot += (wh.on ? wh.vt : (wh.vt || 0) * 0.99) / WR * dt;
      if (!wh.on && th) wh.vt = clamp((wh.vt || 0) + th * 900 * dt, -300, vmax);
    });

    for (const st of springTq) tq += st * (onCount === 1 ? 0.55 : 1);
    c.vx += fx / M * dt; c.vy += fy / M * dt;
    c.w += tq / INERTIA * dt;
    if (!onCount) c.w -= th * 3.6 * dt;
    c.w *= 1 - (onCount ? 1.6 : 0.35) * dt;
    c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.w * dt;

    let nosed = false;
    for (let it = 0; it < 2; it++) {
      for (const [lx, ly] of HULL) {
        const [px, py] = this.toWorld(lx, ly);
        const gy = this.ground(px);
        if (py <= gy) continue;
        if (lx > 20) nosed = true;
        const [nx, ny] = this.normal(px);
        const depth = Math.min(30, (py - gy) * -ny);
        const rx = px - c.x, ry = py - c.y;
        const vpx = c.vx - c.w * ry, vpy = c.vy + c.w * rx;
        const vn = vpx * nx + vpy * ny;
        if (vn < 0) {
          const rn = cross(rx, ry, nx, ny);
          const j = -(1.15) * vn / (1 / M + rn * rn / INERTIA);
          c.vx += nx * j / M; c.vy += ny * j / M; c.w += rn * j / INERTIA;
          const tx = -ny, ty = nx;
          const vt = (c.vx - c.w * ry) * tx + (c.vy + c.w * rx) * ty;
          const rt = cross(rx, ry, tx, ty);
          let jt = -vt / (1 / M + rt * rt / INERTIA);
          jt = clamp(jt, -0.15 * j, 0.15 * j);
          c.vx += tx * jt / M; c.vy += ty * jt / M; c.w += rt * jt / INERTIA;
          if (vn < -260 && it === 0) { s.sound.play('hit'); s.fx.shake(4, 0.15); }
        }
        c.x += nx * depth * 0.5; c.y += ny * depth * 0.5;
      }
    }

    // Tipped onto its nose (front wheel or bumper on the road, tipped well past the slope), the truck
    // falls back onto its wheels. (Before 6 Dec 2026 the bumper's drag held a moving truck there,
    // scraping along on its nose for as long as it moved, gas or not; see test.mjs.)
    const tip = c.a - Math.atan(clamp(this.slope(c.x), -3, 3));
    if ((onCount || nosed) && tip > NOSE_TIP) c.w -= NOSE_RIGHT * (tip - NOSE_TIP) * dt;

    if (onCount === 0) c.air += dt;
    else {
      if (c.air > 0.9 && this.egg.alive && !this.bonus) {
        const [ex, ey] = this.toLocal(this.egg.x, this.egg.y);
        if (Math.abs(ex) < 30 && ey < -10 && ey > -60) {
          const pts = Math.round(c.air * 80) * this.level;
          s.award(pts, W * 0.5, H * 0.3, { chain: true, color: '#38bdf8', size: 24 });
          s.fx.text(W * 0.5, H * 0.22, `BIG AIR ${c.air.toFixed(1)}s!`, { color: '#38bdf8', size: 26 });
          s.sound.play('golden');
          if (c.air >= 1.5) s.unlock('air');
          if (c.launched) s.unlock('bounce');
        }
      }
      if (c.air > 0.3) for (const wh of c.wheels) if (wh.on) for (let i = 0; i < 5; i++) this.puff(wh.x, wh.y + WR - 2, 0);
      c.air = 0; c.launched = false;
    }
  }

  glueEgg() {
    const e = this.egg, c = this.car;
    const [x, y] = this.toWorld(0, -17 - EB);
    e.vx = (x - e.x) * 120; e.vy = (y - e.y) * 120;
    e.x = x; e.y = y; e.a = c.a; e.w = c.w;
  }

  /** Returns true if the egg broke this step. */
  stepEgg(dt) {
    const e = this.egg, c = this.car, s = this.s;
    if (!e.alive) return false;
    e.vy += this.gravity(e.x) * dt;
    e.vx += this.windAt(e.x) * dt;
    e.w *= 1 - 0.6 * dt;
    e.x += e.vx * dt; e.y += e.vy * dt; e.a += e.w * dt;
    const cs = Math.cos(e.a), sn = Math.sin(e.a);
    const near = (e.x - c.x) ** 2 + (e.y - c.y) ** 2 < 120 ** 2;
    let impact = 0;
    for (let it = 0; it < 2; it++) {
      for (const [lx, ly] of EGG_PTS) {
        const px = e.x + lx * cs - ly * sn, py = e.y + lx * sn + ly * cs;
        if (py > this.ground(px)) { this.breakEgg(px, this.ground(px)); return true; }
        if (!near) continue;
        const [qx, qy] = this.toLocal(px, py);
        for (const seg of CUP) {
          const ux = qx - seg.p0[0], uy = qy - seg.p0[1];
          const along = ux * seg.u[0] + uy * seg.u[1];
          if (along < -1 || along > seg.len + 1) continue;
          const d = ux * seg.n[0] + uy * seg.n[1];
          if (d >= 0 || d < -9) continue;
          const ccs = Math.cos(c.a), csn = Math.sin(c.a);
          const nx = seg.n[0] * ccs - seg.n[1] * csn, ny = seg.n[0] * csn + seg.n[1] * ccs;
          const rcx = px - c.x, rcy = py - c.y;
          const svx = c.vx - c.w * rcy, svy = c.vy + c.w * rcx;
          const rex = px - e.x, rey = py - e.y;
          let vrx = e.vx - e.w * rey - svx, vry = e.vy + e.w * rex - svy;
          const vn = vrx * nx + vry * ny;
          if (vn < 0) {
            if (-vn > impact) impact = -vn;
            const rn = cross(rex, rey, nx, ny);
            const j = -(1 + (vn < -50 && !(e.softT > 0) ? 0.4 : 0)) * vn / (1 / EGG_M + rn * rn / EGG_I);
            e.vx += nx * j / EGG_M; e.vy += ny * j / EGG_M; e.w += rn * j / EGG_I;
            vrx = e.vx - e.w * rey - svx; vry = e.vy + e.w * rex - svy;
            const tx = -ny, ty = nx, vt = vrx * tx + vry * ty;
            const rt = cross(rex, rey, tx, ty);
            let jt = -vt / (1 / EGG_M + rt * rt / EGG_I);
            jt = clamp(jt, -0.25 * j, 0.25 * j);
            e.vx += tx * jt / EGG_M; e.vy += ty * jt / EGG_M; e.w += rt * jt / EGG_I;
          }
          e.x += nx * -d * 0.35; e.y += ny * -d * 0.35;
        }
      }
    }
    // fell off and dropped far behind / below the truck
    if (Math.hypot(e.x - c.x, e.y - c.y) > 600) { this.breakEgg(e.x, e.y, true); return true; }
    const crackSpeed = 205 - this.d * 25;
    // a mushroom bounce is a free thrill: the egg does not spring back out of its cup while it lasts,
    // and the first hard knock after it (the landing) cannot crack it
    e.softT = Math.max(0, (e.softT || 0) - dt);
    if (impact > crackSpeed && e.crackCd <= 0 && e.softT > 0 && e.softCrack) {
      e.softCrack = false; e.softT = Math.min(e.softT, 0.4); e.crackCd = 0.35;
      const [sx, sy] = this.scr(e.x, e.y);
      s.fx.text(sx, sy - 40, 'Soft landing!', { color: '#86efac', size: 18 });
    } else if (impact > crackSpeed && e.crackCd <= 0) {
      e.crackCd = 0.35;
      e.cracks++; this.cracksLevel++;
      e.crackSeeds.push(Math.random() * 2 - 1);
      s.sound.play('metal'); s.sound.noise({ dur: 0.12, vol: 0.25, freq: 3000, type: 'highpass' });
      const [sx, sy] = this.scr(e.x, e.y);
      s.fx.text(sx, sy - 40, e.cracks >= 3 ? 'CRACK!!!' : 'Crack!', { color: '#fef3c7', size: 20 });
      s.fx.shake(3, 0.12);
      if (e.cracks >= 3) { this.breakEgg(e.x, e.y + EB); return true; }
    }
    return false;
  }

  /** A mushroom's bounce: truck and egg go up together, the truck flies nearly level (most of its spin
   *  is taken out: a truck that hit the mushroom tilted went over backwards in the long flight, 6 Dec
   *  2026), and the egg can't crack on the landing. (bench.mjs and road-search.mjs call it on their copies.) */
  mushBounce() {
    const c = this.car, boost = -720 - Math.max(0, c.vy);
    c.vy += boost; this.egg.vy += boost; c.w *= MUSH_SPIN;
    this.egg.softT = SOFT_LANDING; this.egg.softCrack = true;
  }

  breakEgg(x, y, lost = false) {
    const e = this.egg, s = this.s;
    if (!e.alive) return;
    e.alive = false;
    e.splat = { x, y: lost ? y : Math.min(y, this.ground(x)), t: 0, lost };
    const [sx, sy] = this.scr(x, y);
    s.sound.play('hit'); s.sound.noise({ dur: 0.3, vol: 0.4, freq: 2500, to: 300 });
    s.fx.burst(sx, sy, { colors: s.gold ? ['#fde047', '#fbbf24', '#fff'] : ['#fffbeb', '#fef3c7', '#fde68a'], count: 26, speed: 260, life: 0.8, gravity: 600 });
    s.fx.burst(sx, sy, { colors: ['#facc15', '#f59e0b'], count: 16, speed: 140, life: 0.7, gravity: 500 });
    s.fx.text(sx, Math.min(sy, H - 60) - 40, 'SPLAT!', { color: '#facc15', size: 30 });
    s.hurt();
  }

  deliver() {
    const s = this.s, L = this.level;
    this.delivered = true;
    const par = this.goalX / PX_PER_M / 13, spare = Math.max(0, Math.floor(par - this.time));
    s.award(500 * L, W / 2, H * 0.36, { color: '#fde047', size: 26 });
    if (spare) s.award(spare * 15 * L, W / 2, H * 0.44, { color: '#86efac', size: 20 });
    const perfect = this.egg.cracks === 0 && s.lives >= this.livesAtStart;
    if (perfect) { s.award(1000 * L, W / 2, H * 0.52, { color: '#fef3c7', size: 22 }); if (L >= 3) s.unlock('clean'); }
    s.fx.text(W / 2, H * 0.24, perfect ? 'PERFECT DELIVERY! 🥚✨' : 'DELIVERED! 🥚', { color: '#fff', size: 34, life: 1.5 });
    s.sound.play('levelup');
    setTimeout(() => {}, 0);
    s.completeLevel();
  }

  onLevelClear() {}

  puff(x, y, dir, oil = false) {
    if (this.dust.length > 160) return;
    const col = oil ? '#111827' : this.T.dirt[0];
    this.dust.push({ x, y, z: (Math.random() - 0.5) * 40, vx: -dir * (60 + Math.random() * 80) + (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 50, life: 0.5 + Math.random() * 0.3, max: 0.8, r: 3 + Math.random() * 4, col });
  }
  tickDust(dt) {
    for (const d of this.dust) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 60 * dt; d.life -= dt; d.r += dt * 8; }
    this.dust = this.dust.filter((d) => d.life > 0);
  }

  // ── Drawing ────────────────────────────────────────────────
  /** screen position of a world point on the road's centre line */
  scr(x, y, z = 0) { const c = this.cam3; c.x = this.cam.x; c.y = this.cam.y; const p = c.p(x, y, z); return p || [W / 2, H / 2, 1]; }

  render(ctx) {
    const T = this.T, cam = this.cam3, t = this.t;
    cam.x = this.cam.x; cam.y = this.cam.y;
    const fog = S.rgb(T.fog);
    // sky
    const sg = ctx.createLinearGradient(0, 0, 0, H);
    sg.addColorStop(0, T.sky[0]); sg.addColorStop(1, T.sky[1]);
    ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
    if (T.stars) for (const st of this.stars) { ctx.globalAlpha = 0.3 + st.z * 0.6 * (0.6 + 0.4 * Math.sin(t * 2 + st.x)); ctx.fillStyle = '#fff'; ctx.fillRect(((st.x - this.cam.x * 0.01 * st.z) % W + W) % W, st.y, 1.5, 1.5); }
    ctx.globalAlpha = 1;
    const sunR = T.stars ? 24 : 32;
    if (!this.s.lowDetail) { ctx.globalAlpha = 0.55; ctx.drawImage(this.s.glowSprite(T.sun, 64), W * 0.8 - sunR * 2.4, 70 - sunR * 2.4, sunR * 4.8, sunR * 4.8); ctx.globalAlpha = 1; }
    ctx.fillStyle = T.sun; ctx.beginPath(); ctx.arc(W * 0.8, 70, sunR, 0, TAU); ctx.fill();
    if (!T.stars) {
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      for (const cl of this.clouds) {
        const x = ((cl.x - this.cam.x * 0.08 - t * 6) % 3000 + 3000) % 3000 - 200;
        if (x > W + 100) continue;
        ctx.beginPath(); ctx.ellipse(x, cl.y, 44 * cl.s, 15 * cl.s, 0, 0, TAU); ctx.ellipse(x + 24 * cl.s, cl.y - 10 * cl.s, 28 * cl.s, 15 * cl.s, 0, 0, TAU); ctx.ellipse(x - 22 * cl.s, cl.y - 4 * cl.s, 22 * cl.s, 12 * cl.s, 0, 0, TAU); ctx.fill();
      }
    }
    // birds — V-silhouettes drifting in the sky
    if (!T.stars && !this.s.lowDetail) {
      ctx.save(); ctx.strokeStyle = 'rgba(20,20,30,0.55)'; ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const bx = ((this.cam.x * 0.14 + i * 390 + t * 20) % 3200) + this.cam.x - 1600;
        const by = 28 + (i % 3) * 24 + Math.sin(t * 2.8 + i * 2.1) * 5;
        const bz = 2600 + (i % 3) * 700;
        const p = cam.p(bx, by, bz); if (!p) continue;
        const flap = Math.sin(t * 6.5 + i * 1.7) * 4.5 * p[2];
        ctx.beginPath(); ctx.moveTo(p[0] - 9 * p[2], p[1] + flap); ctx.lineTo(p[0], p[1]); ctx.lineTo(p[0] + 9 * p[2], p[1] + flap); ctx.stroke();
      }
      ctx.restore();
    }
    // far mountains at real depth (they slide by slowly because they're far away)
    this.mountains(ctx, 5200, 0.0009, 520, T.far, 0.55, fog);
    this.mountains(ctx, 2600, 0.0017, 300, T.mid, 0.3, fog);

    // the land: back field → props behind → road → truck → front verge & cliff face
    const x0 = this.cam.x - 1100, x1 = this.cam.x + 1200;
    this.drawField(ctx, x0, x1, S.RW, 560, fog);
    const lo = this.s.lowDetail;
    const behind = this.props.filter((p, i) => p.z > 0 && p.x > x0 - 200 && p.x < x1 + 200 && !(lo && (i % 2 || p.z > 420))).sort((a, b) => b.z - a.z);
    for (const p of behind) this.drawProp(ctx, p, fog);
    this.drawFarm(ctx, fog);
    this.drawRoad(ctx, x0, x1);
    this.drawWorldThings(ctx);
    this.drawFront(ctx, x0, x1);
    for (const p of this.props.filter((q) => q.z < 0 && q.x > x0 && q.x < x1)) this.drawProp(ctx, p, null);
    // wind streaks
    if (this.streaks.length) {
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.5;
      for (const st of this.streaks) { const a = cam.p(st.x, st.y, st.z), b = cam.p(st.x - Math.sign(st.vx) * 60, st.y, st.z); if (!a || !b) continue; ctx.globalAlpha = Math.min(1, st.life); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      ctx.restore();
    }

    // weather particles overlay (rain / snow / moon dust)
    const wType = T.weather;
    if (wType && this.wxParticles?.length && !lo) {
      ctx.save();
      ctx.strokeStyle = T.wCol; ctx.fillStyle = T.wCol;
      if (wType === 'rain') {
        ctx.lineWidth = 1.2; ctx.beginPath();
        for (const p of this.wxParticles) { ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.vx * 0.018, p.y - p.len); }
        ctx.stroke();
      } else {
        for (const p of this.wxParticles) {
          ctx.globalAlpha = wType === 'dust' ? 0.35 + 0.2 * Math.sin(this.t + p.phase) : 0.65 + 0.2 * Math.sin(this.t * 1.5 + p.phase);
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1; ctx.restore();
    }

    this.drawHud(ctx);
  }

  mountains(ctx, z, freq, amp, col, haze, fog) {
    const cam = this.cam3, c = S.mix(S.rgb(col), fog, haze);
    const k = cam.f / (z - cam.z), span = W / k;
    const baseY = 330;
    ctx.fillStyle = S.css(c); ctx.beginPath();
    const xa = cam.x - span / 2 - 200, xb = cam.x + span / 2 + 200, st = span / 60;
    let first = true;
    for (let x = xa; x <= xb; x += st) {
      const y = baseY - amp * (0.55 + 0.3 * Math.sin(x * freq + z) + 0.15 * Math.sin(x * freq * 3.1 + 1.3 * z)) - 40;
      const p = cam.p(x, y, z); if (!p) continue;
      if (first) { ctx.moveTo(p[0], p[1]); first = false; } else ctx.lineTo(p[0], p[1]);
    }
    ctx.lineTo(W + 10, H + 10); ctx.lineTo(-10, H + 10); ctx.closePath(); ctx.fill();
  }

  /** the meadow behind the road */
  drawField(ctx, x0, x1, za, zb, fog) {
    const cam = this.cam3, T = this.T, g = S.rgb(T.grass);
    const step = STEP * 3;
    for (let x = Math.floor(x0 / step) * step; x < x1; x += step) {
      const ya = this.ground(x), yb = this.ground(x + step);
      if (ya > 1500 || yb > 1500) continue;
      const pa = cam.p(x, ya, zb), pb = cam.p(x + step, yb, zb), pc = cam.p(x + step, yb, za), pd = cam.p(x, ya, za);
      if (!pa || !pd) continue;
      const sl = (yb - ya) / step, lit = clamp(0.85 - sl * 0.6, 0.55, 1.15);
      const c = S.mix(g.map((v) => Math.min(255, v * lit)), fog, 0.12);
      ctx.fillStyle = ctx.strokeStyle = S.css(c);
      ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.lineTo(pc[0], pc[1]); ctx.lineTo(pd[0], pd[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
      // the far edge drops down as a hillside
      const pe = cam.p(x, ya + 400, zb), pf = cam.p(x + step, yb + 400, zb);
      ctx.fillStyle = S.css(S.mix(c, fog, 0.25)); ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.lineTo(pf[0], pf[1]); ctx.lineTo(pe[0], pe[1]); ctx.fill();
    }
  }

  drawRoad(ctx, x0, x1) {
    const cam = this.cam3, T = this.T, road = S.rgb(T.road);
    for (let x = Math.floor(x0 / STEP) * STEP; x < x1; x += STEP) {
      const ya = this.ground(x), yb = this.ground(x + STEP);
      if (ya > 1500 || yb > 1500) continue;
      const pa = cam.p(x, ya, S.RW), pb = cam.p(x + STEP, yb, S.RW), pc = cam.p(x + STEP, yb, -S.RW), pd = cam.p(x, ya, -S.RW);
      if (!pa || !pd) continue;
      const sl = (yb - ya) / STEP, lit = clamp(0.95 - sl * 0.5, 0.6, 1.2);
      let c = road.map((v) => Math.min(255, v * lit));
      if (this.oily(x)) c = [24, 24, 32];
      if (this.lowG.some((z) => x > z.x0 && x < z.x1)) c = S.mix(c, [167, 139, 250], 0.35);
      if ((Math.floor(x / 40) & 1) === 0) c = c.map((v) => Math.min(255, v + 6));
      ctx.fillStyle = ctx.strokeStyle = S.css(c);
      ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.lineTo(pc[0], pc[1]); ctx.lineTo(pd[0], pd[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
      // wheel ruts
      for (const zz of [-24, 24]) { const r1 = cam.p(x, ya, zz), r2 = cam.p(x + STEP, yb, zz); ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(r1[0], r1[1]); ctx.lineTo(r2[0], r2[1]); ctx.stroke(); }
      // edge lines (solid white)
      for (const ze of [-(S.RW - 9), S.RW - 9]) {
        const ea = cam.p(x, ya - 2, ze), eb = cam.p(x + STEP, yb - 2, ze), ec = cam.p(x, ya - 2, ze + (ze < 0 ? 7 : -7)), ed = cam.p(x + STEP, yb - 2, ze + (ze < 0 ? 7 : -7));
        if (!ea || !ec) continue;
        ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.moveTo(ea[0], ea[1]); ctx.lineTo(eb[0], eb[1]); ctx.lineTo(ed[0], ed[1]); ctx.lineTo(ec[0], ec[1]); ctx.closePath(); ctx.fill();
      }
      ctx.lineWidth = 1;
    }
    // centre dashes
    if (!this.s.lowDetail) {
      const dashPer = 160;
      for (let x = Math.floor(x0 / dashPer) * dashPer; x < x1; x += dashPer) {
        const xd = x + 70, ya = this.ground(x), yb = this.ground(xd);
        if (ya > 1500 || yb > 1500) continue;
        const p0 = cam.p(x, ya - 3, 5), p1 = cam.p(xd, yb - 3, 5), p2 = cam.p(xd, yb - 3, -5), p3 = cam.p(x, ya - 3, -5);
        if (!p0 || !p3) continue;
        ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.closePath(); ctx.fill();
      }
    }
    // chasms: dark pits with rocky walls
    for (const gp of this.gaps) {
      if (gp.x1 < x0 || gp.x0 > x1) continue;
      const ya = this.ground(gp.x0 - STEP), yb = this.ground(gp.x1 + 1);
      const a1 = cam.p(gp.x0, ya, S.RW + 300), a2 = cam.p(gp.x1, yb, S.RW + 300), a3 = cam.p(gp.x1, yb, -S.RW), a4 = cam.p(gp.x0, ya, -S.RW);
      const b4 = cam.p(gp.x0, ya + 600, -S.RW), b3 = cam.p(gp.x1, yb + 600, -S.RW);
      if (!a1 || !b4) continue;
      const g = ctx.createLinearGradient(0, Math.min(a1[1], a2[1]), 0, H);
      g.addColorStop(0, '#1c1917'); g.addColorStop(1, '#000');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(a1[0], a1[1]); ctx.lineTo(a2[0], a2[1]); ctx.lineTo(a3[0], a3[1]); ctx.lineTo(b3[0], b3[1]); ctx.lineTo(b4[0], b4[1]); ctx.lineTo(a4[0], a4[1]); ctx.closePath(); ctx.fill();
      // far wall of the chasm, lit
      const w1 = cam.p(gp.x1, yb, S.RW), w2 = cam.p(gp.x1, yb + 300, S.RW), w3 = cam.p(gp.x1, yb + 300, -S.RW);
      ctx.fillStyle = S.css(S.rgb(this.T.dirt[0])); ctx.beginPath(); ctx.moveTo(w1[0], w1[1]); ctx.lineTo(a3[0], a3[1]); ctx.lineTo(w3[0], w3[1]); ctx.lineTo(w2[0], w2[1]); ctx.fill();
      // warning stripes on the launch ramp lip
      const l1 = cam.p(gp.x0 - 6, ya, -S.RW), l2 = cam.p(gp.x0 - 6, ya, S.RW);
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(l1[0], l1[1]); ctx.lineTo(l2[0], l2[1]); ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
    }
  }

  /** front grass verge and the cut-away cliff face of the hill */
  drawFront(ctx, x0, x1) {
    const cam = this.cam3, T = this.T, g = S.rgb(T.grass), d0 = S.rgb(T.dirt[0]), d1 = S.rgb(T.dirt[1]);
    const zf = -S.RW - 90;
    let cliffGrad = null;   // one gradient per frame — it was rebuilt for every 16 px strip
    for (let x = Math.floor(x0 / STEP) * STEP; x < x1; x += STEP) {
      const ya = this.ground(x), yb = this.ground(x + STEP);
      if (ya > 1500 || yb > 1500) continue;
      const pa = cam.p(x, ya, -S.RW), pb = cam.p(x + STEP, yb, -S.RW), pc = cam.p(x + STEP, yb, zf), pd = cam.p(x, ya, zf);
      if (!pa || !pd) continue;
      const sl = (yb - ya) / STEP, lit = clamp(1 - sl * 0.5, 0.7, 1.2);
      ctx.fillStyle = ctx.strokeStyle = S.css(g.map((v) => Math.min(255, v * lit)));
      ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(pb[0], pb[1]); ctx.lineTo(pc[0], pc[1]); ctx.lineTo(pd[0], pd[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
      // cliff face with strata
      const pe = cam.p(x, ya + 420, zf), pf = cam.p(x + STEP, yb + 420, zf);
      if (!cliffGrad) { cliffGrad = ctx.createLinearGradient(0, pd[1], 0, pd[1] + 220); cliffGrad.addColorStop(0, S.css(d0)); cliffGrad.addColorStop(1, S.css(d1)); }
      ctx.fillStyle = cliffGrad; ctx.beginPath(); ctx.moveTo(pd[0], pd[1]); ctx.lineTo(pc[0], pc[1]); ctx.lineTo(pf[0], pf[1]); ctx.lineTo(pe[0], pe[1]); ctx.closePath(); ctx.fill();
      if ((Math.floor(x / STEP) % 7) === 0) { ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(pd[0], pd[1] + 30 + (x % 23), pc[0] - pd[0] + 1, 5); }
    }
  }

  drawProp(ctx, p, fog) {
    const cam = this.cam3, T = this.T, y = this.ground(p.x);
    if (y > 1500) return;
    const haze = fog ? S.mix(S.rgb(T.fog), S.rgb(T.fog), 0) : null;
    const f = fog ? [haze, clamp((p.z - 100) / 900, 0, 0.45)] : null;
    if (p.kind === 'rock') S.drawMesh(ctx, cam, S.ROCK, [p.x, y + 4, p.z], 0, ['#78716c', '#57534e'], { scale: p.s, fog: f });
    else if (p.kind === 'fence') S.drawMesh(ctx, cam, S.FENCE, [p.x, y + 2, p.z], 0, ['#d4a373', '#7c5132'], { scale: p.s, fog: f });
    else S.drawMesh(ctx, cam, p.kind === 'pine' ? S.PINE : S.OAK, [p.x, y + 2, p.z], 0, [T.tree[p.c === 2 ? 2 : 0], T.tree[1], T.tree[2]], { scale: p.s, fog: f });
  }

  drawFarm(ctx, fog) {
    if (this.bonus) return;
    const cam = this.cam3, gx = this.goalX;
    if (Math.abs(gx - this.cam.x) > 1600) return;
    const y = this.ground(gx + 120);
    S.drawMesh(ctx, cam, S.BARN, [gx + 140, y + 2, S.RW + 140], 0, ['#b91c1c', '#7f1d1d', '#451a03', '#f8fafc']);
    S.drawMesh(ctx, cam, S.SILO, [gx + 320, y + 2, S.RW + 85], 0, ['#d1d5db', '#4b5563', '#1d4ed8']);
    // finish arch over the road
    for (const z of [-S.RW - 10, S.RW + 10]) S.drawMesh(ctx, cam, S.POST, [gx, this.ground(gx) + 2, z], 0, ['#f8fafc']);
    const a = cam.p(gx, this.ground(gx) - 118, -S.RW - 10), b = cam.p(gx, this.ground(gx) - 90, S.RW + 10);
    if (a && b) {
      ctx.fillStyle = '#16a34a'; ctx.fillRect(a[0] - 3, a[1], 6, b[1] - a[1] + 14);
      ctx.save(); ctx.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 6); ctx.fillStyle = '#16a34a'; roundRect(ctx, -80, -16, 160, 30, 8); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 15px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🥚 EGG DROP-OFF', 0, 0); ctx.restore();
    }
  }

  drawWorldThings(ctx) {
    const cam = this.cam3, s = this.s, t = this.t, T = this.T;
    // checkpoint flag
    if (!this.bonus && Math.abs(this.checkX - this.cam.x) < 1200) {
      const y = this.ground(this.checkX), base = cam.p(this.checkX, y, -S.RW - 14), top = cam.p(this.checkX, y - 110, -S.RW - 14);
      if (base && top) {
        ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(base[0], base[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
        ctx.fillStyle = this.flagged ? '#22c55e' : '#ef4444'; ctx.beginPath(); ctx.moveTo(top[0], top[1]);
        for (let i = 0; i <= 6; i++) ctx.lineTo(top[0] + i * 7, top[1] + Math.sin(t * 6 + i) * 3); ctx.lineTo(top[0] + 42, top[1] + 24); ctx.lineTo(top[0], top[1] + 24); ctx.fill();
      }
    }
    // mushrooms
    for (const m of this.mushrooms) {
      if (Math.abs(m.x - this.cam.x) > 1100) continue;
      const sq = 1 - (m.squash || 0) * 0.35;
      S.drawMesh(ctx, cam, S.MUSHROOM, [m.x, this.ground(m.x) + 2, 0], 0, ['#ef4444', '#fef3c7', '#ffffff'], { scale: 1.2 * sq });
    }
    // coins (spinning 3D discs)
    for (const cn of this.coins) {
      if (cn.got || Math.abs(cn.x - this.cam.x) > 1100) continue;
      const p = cam.p(cn.x, cn.y, 0); if (!p) continue;
      const r = 11 * p[2], sx = Math.max(0.15, Math.abs(Math.cos(t * 3 + cn.spin)));
      ctx.fillStyle = '#b45309'; ctx.beginPath(); ctx.ellipse(p[0] + 1.5, p[1], r * sx, r, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.ellipse(p[0], p[1], r * sx, r, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.ellipse(p[0] - r * sx * 0.3, p[1] - r * 0.3, r * sx * 0.3, r * 0.3, 0, 0, TAU); ctx.fill();
    }
    // dust
    for (const d of this.dust) { const p = cam.p(d.x, d.y, d.z); if (!p) continue; ctx.globalAlpha = d.life / d.max * 0.6; ctx.fillStyle = d.col; ctx.beginPath(); ctx.arc(p[0], p[1], d.r * p[2], 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
    // the truck: far wheels, body, egg, near wheels
    const c = this.car, gold = s.gold;
    const paint = gold ? ['#fbbf24', '#78350f', '#fef3c7', '#fff7ae', '#fde68a'] : ['#f97316', '#1f2937', '#bae6fd', '#fde047', '#e5e7eb'];
    const wheelPal = ['#111827', '#1f2937', '#000', '#000', gold ? '#fde047' : '#cbd5e1', '#374151', '#64748b'];
    for (const wh of c.wheels) S.drawMesh(ctx, cam, S.WHEEL, [wh.x, wh.y, 23], wh.rot, wheelPal);
    // shadow under the truck
    const sp = cam.p(c.x, this.ground(c.x), 0);
    if (sp && this.ground(c.x) < 1500) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(sp[0], sp[1], 52 * sp[2], 9 * sp[2], 0, 0, TAU); ctx.fill(); }
    S.drawMesh(ctx, cam, S.TRUCK, [c.x, c.y, 0], c.a, paint);
    this.drawEgg(ctx);
    for (const wh of c.wheels) S.drawMesh(ctx, cam, S.WHEEL, [wh.x, wh.y, -23], wh.rot, wheelPal);
  }

  drawEgg(ctx) {
    const e = this.egg, cam = this.cam3, s = this.s;
    if (e.alive) {
      const gold = this.bonus || s.gold;
      // soft shadow on the ground below the egg
      const eGndY = this.ground(e.x);
      if (eGndY < 1500) {
        const sp = cam.p(e.x, eGndY, 0);
        if (sp) { const dist = Math.max(0, 1 - (e.y - eGndY) / 280); ctx.globalAlpha = 0.22 * dist; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(sp[0], sp[1], 18 * sp[2], 5 * sp[2], 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
      }
      S.drawMesh(ctx, cam, S.EGG, [e.x, e.y, 0], e.a, [gold ? '#facc15' : '#fff7ed'], { amb: 0.62 });
      const p = cam.p(e.x, e.y, -11);
      if (p && e.cracks) {
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(e.a); ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.4;
        e.crackSeeds.forEach((sd, i) => { const k = p[2]; ctx.beginPath(); ctx.moveTo(sd * 6 * k, (-12 + i * 6) * k); ctx.lineTo((sd * 6 + 4) * k, (-8 + i * 6) * k); ctx.lineTo((sd * 6 - 2) * k, (-3 + i * 6) * k); ctx.lineTo((sd * 6 + 3) * k, (2 + i * 6) * k); ctx.stroke(); });
        ctx.restore();
      }
    } else if (e.splat && !e.splat.lost) {
      const p = cam.p(e.splat.x, e.splat.y, 0); if (!p) return;
      const k = p[2], gr = Math.min(1, e.splat.t * 3 + 0.4);
      ctx.fillStyle = '#fffbeb'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 34 * k * gr, 7 * k, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.ellipse(p[0] + 3 * k, p[1] - 2 * k, 11 * k, 5 * k, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fef3c7'; for (const d of [-26, -14, 18, 28]) { ctx.beginPath(); ctx.moveTo(p[0] + d * k, p[1]); ctx.lineTo(p[0] + d * 0.8 * k, p[1] - 9 * k); ctx.lineTo(p[0] + (d + 5) * k, p[1]); ctx.fill(); }
    }
  }

  drawHud(ctx) {
    const s = this.s, e = this.egg;
    ctx.save();
    // the 800-wide landscape stage shrinks to ~49% on a phone, which left the HUD at ~7 css px —
    // draw the whole HUD in a narrower, scaled-up space so its text stays readable
    const cssW = s.canvas.clientWidth || W;
    const K = clamp(W / Math.max(1, cssW) * 0.55, 1, 1.9);
    ctx.scale(K, K);
    const Wk = W / K;
    if (this.bonus) progressBar(ctx, 14, 12, Wk - 28, 20, s.bonusLeft / 20, '#fbbf24', `★ GOLDEN EGG RUN · ${Math.ceil(s.bonusLeft)}s`);
    else {
      const frac = clamp(this.maxX / this.goalX, 0, 1), m = Math.max(0, Math.round((this.goalX - this.car.x) / PX_PER_M));
      progressBar(ctx, 14, 12, Wk - 200, 20, frac, '#4ade80', this.delivered ? 'Delivered!' : `🚚 ${m} m to the farm`);
      // checkpoint tick on the bar
      ctx.fillStyle = this.flagged ? '#22c55e' : '#fff'; ctx.fillRect(14 + (Wk - 200) * 0.5 - 1, 9, 3, 26);
      // the egg's condition
      ctx.fillStyle = 'rgba(0,0,0,.35)'; roundRect(ctx, Wk - 176, 8, 162, 28, 14); ctx.fill();
      ctx.font = '800 14px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.fillText('Egg', Wk - 164, 22);
      for (let i = 0; i < 3; i++) {
        const cx = Wk - 116 + i * 30, broken = i < (e.alive ? e.cracks : 3);
        ctx.fillStyle = broken ? '#7f1d1d' : s.gold ? '#facc15' : '#fff7ed';
        ctx.beginPath(); ctx.ellipse(cx, 22, 8, 10, 0, 0, TAU); ctx.fill();
        if (broken) { ctx.strokeStyle = '#fca5a5'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx - 5, 18); ctx.lineTo(cx, 23); ctx.lineTo(cx - 2, 26); ctx.lineTo(cx + 4, 30); ctx.stroke(); }
      }
    }
    const hint = this.s.bands?.bottom >= 150 ? 'Hold GAS to drive · BRAKE to slow' : this.s.coarse ? 'Hold right side: drive · left side: brake' : '→ drive · ← brake · in the air → tips back, ← tips forward';
    if (this.time < 6) { ctx.font = '700 13px system-ui'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText(hint, Wk / 2, H / K - 10); }
    if (s.gold) { ctx.fillStyle = '#fbbf24'; ctx.font = '800 12px system-ui'; ctx.textAlign = 'right'; ctx.fillText('★ GOLDEN EGG TRUCK', Wk - 14, 50); }
    ctx.restore();
    if (s.bands?.bottom >= 150) this.drawPedals(ctx, s);
  }

  /** The portrait pedal deck, drawn over the band below the scene (box coords, y > H). */
  drawPedals(ctx, s) {
    const y0 = H, bh = s.bands.bottom;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + bh);
    g.addColorStop(0, '#1a2032'); g.addColorStop(1, '#0a0e1c');
    ctx.fillStyle = g; ctx.fillRect(0, y0, W, bh);
    ctx.fillStyle = 'rgba(252,211,77,.5)'; ctx.fillRect(0, y0, W, 3);
    // which pedals are held (any finger or key)
    let gas = false, brake = false;
    const mark = (x) => { if (x > W * 0.45) gas = true; else brake = true; };
    const i = s.input;
    if (i.pointers?.size) for (const p of i.pointers.values()) mark(p.x);
    else if (i.pointer.down) mark(i.pointer.x);
    if (i.isDown('right') || i.isDown('up') || i.isDown('action')) gas = true;
    if (i.isDown('left') || i.isDown('down')) brake = true;
    const pedal = (x0, x1, label, sub, col, hot) => {
      const pad = 30, py = y0 + 22, ph = bh - 44;   // 30 px off the screen edges (iPhone edge swipes)
      ctx.fillStyle = hot ? col + '44' : 'rgba(255,255,255,.06)';
      roundRect(ctx, x0 + pad, py, x1 - x0 - pad * 2, ph, 24); ctx.fill();
      ctx.strokeStyle = hot ? col : col + '88'; ctx.lineWidth = hot ? 5 : 3;
      roundRect(ctx, x0 + pad, py, x1 - x0 - pad * 2, ph, 24); ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = hot ? '#fff' : col;
      ctx.font = `800 ${Math.round(Math.min(46, ph * 0.26))}px system-ui`;
      ctx.fillText(label, (x0 + x1) / 2, py + ph * 0.4);
      ctx.fillStyle = 'rgba(226,232,240,.55)';
      ctx.font = `600 ${Math.round(Math.min(20, ph * 0.12))}px system-ui`;
      ctx.fillText(sub, (x0 + x1) / 2, py + ph * 0.72);
    };
    pedal(0, W * 0.45, '◀ BRAKE', 'in the air: tips forward', '#f87171', brake);
    pedal(W * 0.45, W, 'GAS ▶', 'in the air: tips back', '#4ade80', gas);
  }
}
void Store;
