// ─────────────────────────────────────────────────────────────
//  FROST CATAPULT · WORLD
//  The rules of the game on top of physics.js, with no drawing: the field, the levels, the
//  catapult's flight, and what snow and ice do. A snowball FREEZES what it hits (the blocks near
//  the hit turn to ice and weld into one brittle lump, and any imp there freezes); a snowball that
//  hits ICE SHATTERS it. A lump that lands hard shatters too, and an imp that falls hard freezes.
//  Freeze every imp to retake the level. The game, its tests, checker and bots all share this file.
// ─────────────────────────────────────────────────────────────
import { World, Body, box, circle, weld, resetIds } from './physics.js';
import { makeRng } from '../../assets/js/rng.js';

export const FINAL_LEVEL = 20;
export const GROUND_Y = 560;               // world y of the ground's surface
export const FIELD_W = 1200;               // world width the overview shows
export const LAUNCH = { x: 150, y: 452 };  // where the snowball leaves the catapult's cup
export const ROLL_MIN = 8, ROLL_MAX = 17;  // snowball radius: freshly packed → rolled as big as it gets
export const ROLL_T = 1.25;                // seconds of rolling from smallest to biggest
export const BALL_DENS = 2.4;
export const vmaxFor = (r) => 1100 - 24 * (r - ROLL_MIN);   // a big snowball is slower: it's a lob
export const freezeR = (r) => 10 + 2.6 * r;                 // how far the frost spreads from the hit
export const STEP = 1 / 120;
export const PHYS_DT = 1 / 60;            // the physics runs at 60 steps a second (every other engine step)
export const MIN_PULL = 0.12;              // a weaker pull than this puts the snowball down again

// what the blocks are made of
export const MAT = {
  wood:  { density: 0.6, friction: 0.7, restitution: 0.04 },
  ice:   { density: 0.9, friction: 0.25, restitution: 0.02 },
  stone: { density: 2.2, friction: 0.8, restitution: 0.02 },
};
export const IMP = { hx: 11, hy: 13, density: 0.55 };
// impacts (change of speed in px/s, from the contact impulse over the body's mass)
export const ICE_SHATTER_DV = 330;          // a lump or ice block landing this hard shatters
export const IMP_KO_DV = 400;               // an imp landing this hard is knocked cold and freezes
export const WOOD_BREAK_DV = 520;           // a plank struck this hard snaps
export const SETTLE_MAX = 6;                // seconds a shot may take to settle before the next is ready
export const READY_AFTER = 0.7;             // seconds after the snowball is gone before the next is ready

// the imps' turn: after each shot settles (while snowballs are left) the imps do something about it
export const TURN_T = 1.3;                  // seconds the imps' turn takes
export const TURN_WAIT = 2.2;               // the turn starts once things stop, or this long after the snowball broke up
export const THAW_FROM = 3;                 // from this level a live imp's fire thaws a frozen block it touches
export const RESCUE_FROM = 7;               // from this level it thaws a frozen friend it touches (one a turn)
export const SCURRY_FROM = 5;               // from this level imps near the last hit run away from it along their floor
export const BUILD_FROM = 10;               // from this level an imp on solid ground puts up a crate in front of itself
export const THAW_REACH = 50;               // how far an imp's fire breath reaches
export const MAX_CRATES = 2;                // crates a level, at most
export const SCURRY_V = 70, SCURRY_MAX = 44, SCURRY_NEAR = 160;

// points (× level, in the combo)
export const PTS = { freeze: 100, shatterImp: 60, shatter: 8, snap: 6, shot: 150 };

// ── Levels ───────────────────────────────────────────────────
// Every level is the same for every player (it comes from the level number): its checker
// (check.mjs) proves each one stands up on its own and can be won after a wasted shot.
export const POST = { hx: 7, hy: 30 }, PLANK_H = 7, CUBE = 15;

/** The plan of a level: blocks, imps and plinths, before any physics. */
export function levelPlan(L) {
  const rng = makeRng(L * 7919 + 1013);
  const plan = { L, blocks: [], imps: [], plinths: [], shots: 3, tips: [] };
  const spec = SPECS[Math.min(L, SPECS.length) - 1];
  plan.shots = spec.shots;
  let x = spec.at;
  for (const part of spec.parts) {
    const [kind, arg] = part;
    let baseY = GROUND_Y;
    const ph = part[2]?.plinth || 0;
    const w = kind === 'frame' ? arg.w : kind === 'pile' ? arg.cols * CUBE * 2 : 60;
    if (ph) { plan.plinths.push({ x: x + w / 2, w: w + 40, h: ph }); baseY -= ph; }
    if (kind === 'frame') frame(plan, x, baseY, arg, rng);
    else if (kind === 'pile') pile(plan, x, baseY, arg, rng);
    else if (kind === 'imp') plan.imps.push({ x: x + 11, y: baseY - IMP.hy });
    x += w + (part[2]?.gap ?? 70);
  }
  return plan;
}
// A frame: posts at both ends of each floor, a plank across, floors stacked. imps: where they stand.
function frame(plan, x0, baseY, { w, floors, imps = [], ice = [], roof = false, mid = false }, rng) {
  let y = baseY;
  for (let f = 0; f < floors; f++) {
    const mat = ice.includes(f) ? 'ice' : 'wood';
    const px = [x0 + POST.hx + 4, x0 + w - POST.hx - 4];
    if (mid) px.splice(1, 0, x0 + w / 2);
    for (const cx of px) plan.blocks.push({ x: cx, y: y - POST.hy, hx: POST.hx, hy: POST.hy, mat });
    y -= POST.hy * 2;
    plan.blocks.push({ x: x0 + w / 2, y: y - PLANK_H, hx: w / 2, hy: PLANK_H, mat: 'wood' });
    y -= PLANK_H * 2;
    // imps: 'in' stands on the floor below this plank, 'on' stands on this plank
    for (const im of imps.filter((i) => i.f === f)) {
      const ix = x0 + w * (im.at ?? 0.5);
      if (im.where === 'in') plan.imps.push({ x: ix, y: y + PLANK_H * 2 + POST.hy * 2 - IMP.hy });
      else plan.imps.push({ x: ix, y: y - IMP.hy });
    }
  }
  if (roof) { plan.blocks.push({ x: x0 + w / 2, y: y - CUBE, hx: CUBE, hy: CUBE, mat: 'ice' }); }
}
// A pile of ice cubes, an imp on top
function pile(plan, x0, baseY, { cols, rows, top = true, mat = 'ice' }) {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    plan.blocks.push({ x: x0 + CUBE + c * CUBE * 2, y: baseY - CUBE - r * CUBE * 2, hx: CUBE, hy: CUBE, mat });
  }
  if (top) plan.imps.push({ x: x0 + cols * CUBE, y: baseY - rows * CUBE * 2 - IMP.hy });
}

const F = (w, floors, imps, more = {}) => ['frame', { w, floors, imps, ...more }];
const IN = (f, at) => ({ f, where: 'in', at }), ON = (f, at) => ({ f, where: 'on', at });
// The 20 levels: where the first structure starts, the parts left to right, and the snowballs.
const SPECS = [
  { at: 700, shots: 3, parts: [F(110, 1, [ON(0)])] },
  { at: 680, shots: 2, parts: [F(110, 2, [ON(1)])] },
  { at: 640, shots: 3, parts: [F(110, 1, [IN(0)]), F(110, 1, [ON(0)])] },
  { at: 660, shots: 4, parts: [['pile', { cols: 2, rows: 2 }], F(120, 2, [IN(0), ON(1)])] },
  { at: 620, shots: 3, parts: [F(110, 2, [IN(1), ON(1)]), F(100, 1, [ON(0)], {}), ] },
  { at: 640, shots: 2, parts: [F(130, 3, [IN(0), IN(2)], { ice: [1] })] },
  { at: 620, shots: 3, parts: [F(110, 2, [ON(1)], {}), F(120, 3, [IN(0), IN(2)], { ice: [1] }), ['imp', 0, { plinth: 60 }]] },
  { at: 640, shots: 4, parts: [F(120, 2, [IN(0), IN(1)], {}, ), F(120, 2, [IN(1), ON(1)], { ice: [0] })] },
  { at: 600, shots: 4, parts: [F(110, 1, [IN(0)], { roof: true }), ['pile', { cols: 3, rows: 2 }, { gap: 50 }], F(110, 2, [ON(1)])] },
  { at: 600, shots: 5, parts: [F(150, 2, [IN(0, 0.3), ON(1)], { mid: true }), F(110, 3, [IN(1), ON(2)])] },
  { at: 610, shots: 3, parts: [F(110, 2, [IN(1)], { plinth: 70 }), F(120, 3, [IN(0), IN(1), ON(2)], { ice: [0, 2] })] },
  { at: 600, shots: 4, parts: [['pile', { cols: 2, rows: 3 }], F(120, 3, [IN(0), IN(2)], {}), F(110, 2, [ON(1)], { roof: true })] },
  { at: 590, shots: 5, parts: [F(150, 3, [IN(0, 0.3), IN(1, 0.7), ON(2)], { mid: true, ice: [1] }), F(110, 2, [IN(0), ON(1)], { plinth: 50 })] },
  { at: 600, shots: 6, parts: [F(110, 2, [IN(0), IN(1)]), F(110, 3, [IN(1), ON(2)], { ice: [2] }), F(110, 2, [IN(1), ON(1)])] },
  { at: 590, shots: 6, parts: [F(130, 4, [IN(0), IN(2), ON(3)], { ice: [1, 3] }), F(120, 3, [IN(1), ON(2)], { plinth: 60 })] },
  { at: 580, shots: 6, parts: [F(150, 3, [IN(0, 0.3), IN(1, 0.7), IN(2, 0.3), ON(2)], { mid: true }), ['pile', { cols: 2, rows: 3 }, { gap: 50 }], F(110, 3, [IN(1), ON(2)])] },
  { at: 580, shots: 4, parts: [F(120, 3, [IN(0), IN(2)], { plinth: 50, ice: [1] }), F(120, 4, [IN(1), IN(3), ON(3)], { ice: [2] })] },
  { at: 570, shots: 4, parts: [F(110, 3, [IN(0), ON(2)]), F(150, 3, [IN(0, 0.3), IN(1, 0.7), IN(2, 0.5)], { mid: true, ice: [0] }), F(110, 2, [IN(1)], { plinth: 70 })] },
  { at: 570, shots: 4, parts: [F(130, 4, [IN(0), IN(1), IN(3), ON(3)], { ice: [0, 2] }), F(130, 4, [IN(1), IN(2), ON(3)], { ice: [1, 3] })] },
  { at: 560, shots: 9, parts: [F(110, 3, [IN(0), IN(2), ON(2)], { ice: [1] }), F(150, 4, [IN(0, 0.3), IN(1, 0.7), IN(3, 0.5), ON(3)], { mid: true, ice: [2] }), F(110, 3, [IN(1), ON(2)], { plinth: 60, ice: [0] })] },
];

// ── The simulation of one level ──────────────────────────────
export class Sim {
  constructor(L) {
    this.L = L;
    this.plan = levelPlan(L);
    resetIds();
    this.world = new World();
    this.events = [];          // what happened this step, for the game to show (freeze, shatter, ko, snap, splat…)
    this.t = 0;
    this.shotsLeft = this.plan.shots;
    this.ball = null;          // the snowball in flight
    this.sinceShot = Infinity; // seconds since the last shot left the cup
    this.goneT = Infinity;     // seconds since the last snowball broke up
    this.lastHitAt = null;
    this.fired = 0;            // shots fired so far
    this.turned = 0;           // imps' turns taken (one after each shot but the last)
    this.turn = null;          // the imps' turn going on now: { t, acts }
    this.crates = 0;           // crates the imps have built
    const w = this.world;
    // the ground (and a thick floor far below the field so nothing falls forever)
    w.add(new Body({ x: FIELD_W / 2, y: GROUND_Y + 200, shapes: [box(FIELD_W * 2, 200)], isStatic: true, kind: 'ground', friction: 0.9 }));
    for (const p of this.plan.plinths) w.add(new Body({ x: p.x, y: GROUND_Y - p.h / 2, shapes: [box(p.w / 2, p.h / 2)], isStatic: true, kind: 'plinth', friction: 0.9, data: { h: p.h, w: p.w } }));
    for (const b of this.plan.blocks) this.addBlock(b.x, b.y, b.hx, b.hy, b.mat, 0);
    for (const im of this.plan.imps) {
      const body = w.add(new Body({ x: im.x, y: im.y, shapes: [box(IMP.hx, IMP.hy)], density: IMP.density, friction: 0.8, kind: 'imp', data: { frozen: false } }));
      body.angDamp = 2;
    }
    this.impCount = this.plan.imps.length;
    // let it settle for a moment, then put the whole level to sleep: it stands perfectly still until hit
    for (let i = 0; i < 45; i++) w.step(PHYS_DT);
    for (const b of w.bodies) if (!b.static) { b.sleep = true; b.vx = b.vy = b.w = 0; }
    w.hits.length = 0;
    this.startPos = new Map(w.bodies.map((b) => [b, { x: b.x, y: b.y, a: b.a }]));
  }
  /** A copy of the level as it stands, to try a shot out on (the bot's look-ahead, the checker). */
  clone() {
    const c = Object.create(Sim.prototype);
    Object.assign(c, this);
    const { world, map } = this.world.clone();
    c.world = world; c.events = [];
    c.ball = this.ball ? map.get(this.ball) : null;
    if (this.turn) c.turn = { t: this.turn.t, acts: this.turn.acts.map((a) => ({ ...a, imp: map.get(a.imp) || a.imp, what: a.what ? map.get(a.what) || a.what : null })) };
    return c;
  }
  addBlock(x, y, hx, hy, mat, a) {
    const m = MAT[mat];
    const b = new Body({ x, y, a, shapes: [box(hx, hy)], density: m.density, friction: m.friction, restitution: m.restitution, kind: 'block', data: { mat, frozen: mat === 'ice', cracks: 0, seed: (x * 13 + y * 7) | 0 } });
    b.angDamp = 0.3;
    return this.world.add(b);
  }

  /** Imps not frozen yet (bodies). */
  liveImps() { return this.world.bodies.filter((b) => b.kind === 'imp' && !b.data.frozen); }
  impsLeft() { return this.liveImps().length; }
  frozenCount() { return this.impCount - this.impsLeft(); }
  /** Ready for the next shot: no snowball in the air and things have had a moment. */
  ready() { return !this.ball && this.shotsLeft > 0 && this.goneT >= READY_AFTER && !this.turnPending(); }
  /** The imps still have their turn to take before the next shot. */
  turnPending() { return !!this.turn || (this.turned < this.fired && this.shotsLeft > 0 && !this.won()); }
  /** Everything has stopped (or it's been long enough): the shot is over. */
  settled() { return !this.ball && (!this.world.awake() || this.sinceShot > SETTLE_MAX) && this.goneT > 0.4; }
  won() { return this.impsLeft() === 0; }
  lost() { return !this.won() && this.shotsLeft === 0 && this.settled(); }

  /** Where a snowball fired with this aim would be after t seconds (no air drag). */
  static path(angle, pull, r, t) {
    const v = pull * vmaxFor(r);
    return { x: LAUNCH.x + Math.cos(angle) * v * t, y: LAUNCH.y - Math.sin(angle) * v * t + 0.5 * 980 * t * t };
  }

  /** Fire: angle in radians above the horizontal, pull 0..1, r the snowball's radius. */
  fire(angle, pull, r) {
    if (!this.ready()) return false;
    pull = Math.max(0, Math.min(1, pull)); r = Math.max(ROLL_MIN, Math.min(ROLL_MAX, r));
    const v = pull * vmaxFor(r);
    const b = new Body({ x: LAUNCH.x, y: LAUNCH.y, shapes: [circle(r)], density: BALL_DENS, friction: 0.5, restitution: 0.15, kind: 'ball', data: { r, hit: false, life: 0 } });
    b.vx = Math.cos(angle) * v; b.vy = -Math.sin(angle) * v; b.w = 4;
    b.noSleep = true; b.angDamp = 0.5;
    this.world.add(b);
    this.ball = b; this.shotsLeft--; this.sinceShot = 0; this.goneT = 0; this.fired++;
    this.events.push({ type: 'fire', r, v });
    return true;
  }

  step(dt = STEP) {
    this.t += dt; this.sinceShot += dt;
    this.acc = (this.acc || 0) + dt;
    if (this.acc < PHYS_DT - 1e-9) return;
    this.acc -= PHYS_DT; dt = PHYS_DT;
    const w = this.world;
    w.step(dt);
    const ball = this.ball;
    if (ball) {
      ball.data.life += dt;
      if (ball.data.hit) ball.data.after += dt;
    } else this.goneT += dt;
    // what the contacts did
    const toShatter = new Set(), toFreeze = [], toKO = new Set(), toSnap = new Set();
    for (const h of w.hits) {
      for (const [me, other] of [[h.a, h.b], [h.b, h.a]]) {
        if (me.removed || me.static) continue;
        const dv = me.invM * h.j;
        if (me === ball) {
          if (!ball.data.hit && other.kind !== 'ball') {
            ball.data.hit = true; ball.data.after = 0; this.lastHitAt = { x: h.x, y: h.y };
            if (other.static) { this.events.push({ type: 'splat', x: h.x, y: h.y, r: ball.data.r }); ball.data.ground = true; continue; }
            if (isIce(other)) toShatter.add(other);
            else toFreeze.push({ x: h.x, y: h.y, r: ball.data.r, struck: other });
          }
          continue;
        }
        if (other === ball) continue;           // the snowball's own knock is handled above
        if (isIce(me) && dv > ICE_SHATTER_DV) toShatter.add(me);
        else if (me.kind === 'imp' && !me.data.frozen && dv > IMP_KO_DV) toKO.add(me);
        else if (me.kind === 'block' && me.data.mat === 'wood' && dv > WOOD_BREAK_DV && me.shapes[0].hx > 30) toSnap.add(me);
      }
    }
    for (const f of toFreeze) this.freezeAt(f.x, f.y, f.r, f.struck);
    for (const b of toShatter) if (!b.removed) this.shatter(b, 'hit');
    for (const b of toKO) if (!b.removed && !b.data.frozen) this.freezeImp(b, 'ko');
    for (const b of toSnap) if (!b.removed) this.snap(b);
    // imps that fall off the field are frozen by the cold moat
    for (const b of w.bodies) {
      if (b.kind === 'imp' && !b.data.frozen && (b.y > GROUND_Y + 40 || b.x < -100 || b.x > FIELD_W + 300)) this.freezeImp(b, 'moat');
      if (!b.static && (b.y > GROUND_Y + 600 || b.x < -400 || b.x > FIELD_W + 800)) { w.remove(b); if (b === this.ball) this.ball = null; }
    }
    // the snowball breaks up soon after its hit (long enough to give its knock), or when it stops
    if (this.ball && !this.ball.removed) {
      const d = this.ball.data;
      if ((d.hit && d.after > (d.ground ? 0.05 : 0.1)) || d.life > 5) {
        this.events.push({ type: 'poof', x: this.ball.x, y: this.ball.y, r: d.r });
        w.remove(this.ball); this.ball = null;
      }
    } else if (this.ball?.removed) this.ball = null;
    this.impsTurn(dt);
  }

  // ── The imps' turn ─────────────────────────────────────────
  /** Start the imps' turn once the shot has settled, play it out, then the next snowball is ready. */
  impsTurn(dt) {
    if (!this.turn) {
      if (this.turned >= this.fired || this.ball || this.shotsLeft <= 0 || this.won()) return;
      if (this.goneT < READY_AFTER || (this.world.awake() && this.goneT < TURN_WAIT)) return;
      const acts = this.planTurn();
      this.turned = this.fired;
      if (!acts.length) return;
      this.turn = { t: 0, acts };
      this.events.push({ type: 'turn', acts: acts.map((a) => ({ type: a.type, x: a.imp.x, y: a.imp.y, tx: a.tx, what: a.what, imp: a.imp })) });
      return;
    }
    const T = this.turn;
    T.t += dt;
    for (const a of T.acts) {
      const imp = a.imp;
      if (imp.removed || imp.data.frozen) { a.done = true; continue; }
      if (a.type === 'scurry' && !a.done) {
        const d = a.tx - imp.x;
        if (Math.abs(d) < 2 || T.t > TURN_T) { imp.vx = 0; a.done = true; }
        else { imp.wake(); imp.vx = Math.sign(d) * SCURRY_V; }
      }
      if ((a.type === 'thaw' || a.type === 'rescue') && !a.done && T.t >= TURN_T * 0.7) {
        a.done = true;
        const o = a.what;
        if (o && !o.removed && o.data.frozen) {
          const freed = o.kind === 'lump' ? this.melt(o, a.type === 'rescue') : (this.thawBody(o), [o]);
          this.events.push({ type: a.type, x: o.x, y: o.y, bodies: freed, by: imp });
        }
      }
      if (a.type === 'build' && !a.done && T.t >= TURN_T * 0.45) {
        a.done = true;
        if (this.clearAt(a.tx, a.ty, CUBE + 1)) {
          const c = this.addBlock(a.tx, a.ty, CUBE, CUBE, 'wood', 0);
          c.data.crate = true; c.data.builtAt = this.t; this.crates++;
          this.events.push({ type: 'build', x: a.tx, y: a.ty, body: c, by: imp });
        }
      }
    }
    if (T.t >= TURN_T) { for (const a of T.acts) if (a.type === 'scurry' && !a.imp.removed) a.imp.vx = 0; this.turn = null; this.goneT = Math.max(this.goneT, READY_AFTER); }
  }
  thawBody(o) {
    o.data.frozen = false; o.data.thawAt = this.t;
    if (o.kind === 'imp') { o.angDamp = 2; o.data.how = null; }
    o.wake();
  }
  /** A frozen lump melts apart into what it was made of: frozen timber is timber again, ice stays ice,
   *  and an imp inside comes back to life only when it's a rescue. Returns the bodies that thawed. */
  melt(lump, rescue) {
    const w = this.world, out = [];
    w.remove(lump);
    for (const p of lump.data.parts) {
      const q = partWorld(lump, p);
      let b;
      if (p.kind === 'imp') {
        b = w.add(new Body({ x: q.x, y: q.y, a: q.a, shapes: [box(IMP.hx, IMP.hy)], density: IMP.density, friction: 0.8, kind: 'imp', data: { frozen: true, frostAt: lump.data.frostAt } }));
        b.angDamp = 0.3;
        if (rescue) { this.thawBody(b); out.push(b); }
      } else {
        b = this.addBlock(q.x, q.y, p.hx, p.hy, p.mat, q.a);
        b.data.seed = p.seed;
        if (p.mat !== 'ice') { b.data.frozen = false; b.data.thawAt = this.t; out.push(b); }
      }
      b.vx = lump.vx; b.vy = lump.vy; b.wake();
    }
    return out;
  }
  /** What each live imp does this turn (the same every time for the same level as it stands). */
  planTurn() {
    const L = this.L, acts = [], busy = new Set(), taken = new Set();
    const imps = this.liveImps().sort((a, b) => a.id - b.id);
    let rescued = 0, built = 0;
    for (const imp of imps) {
      // 1. fire melts ice: a frozen friend first (from RESCUE_FROM), else a frozen block it touches
      if (L >= THAW_FROM) {
        const near = this.world.bodies.filter((o) => o !== imp && !o.static && !o.removed && !taken.has(o) && o.data.frozen
          && (o.kind === 'imp' || o.kind === 'lump' || (o.kind === 'block' && o.data.mat === 'wood')) && nearBody(o, imp.x, imp.y, THAW_REACH));
        const hasImp = (o) => o.kind === 'imp' || (o.kind === 'lump' && o.data.imps > 0);
        const friend = L >= RESCUE_FROM && rescued < 1 ? near.find(hasImp) : null;
        const block = near.find((o) => !hasImp(o));
        const what = friend || block;
        if (what) {
          taken.add(what); busy.add(imp); if (friend) rescued++;
          acts.push({ type: friend ? 'rescue' : 'thaw', imp, what });
          continue;
        }
      }
      const sup = this.supportOf(imp);
      // 2. run from the last hit, along the floor it stands on
      if (L >= SCURRY_FROM && sup && this.lastHitAt && Math.hypot(this.lastHitAt.x - imp.x, this.lastHitAt.y - imp.y) < SCURRY_NEAR) {
        const dir = this.lastHitAt.x <= imp.x ? 1 : -1;
        const lo = sup.lo + IMP.hx + 3, hi = sup.hi - IMP.hx - 3;
        const tx = Math.max(lo, Math.min(hi, imp.x + dir * SCURRY_MAX));
        if (Math.abs(tx - imp.x) > 6) { acts.push({ type: 'scurry', imp, tx }); busy.add(imp); continue; }
      }
      // 3. put up a crate in front (towards the catapult), on solid ground
      if (L >= BUILD_FROM && sup?.solid && this.crates + built < MAX_CRATES) {
        const ty = sup.top - CUBE - 0.5;
        for (let tx = imp.x - IMP.hx - CUBE - 8; tx - CUBE > sup.lo && tx > LAUNCH.x + 260; tx -= 6) {
          if (this.clearAt(tx, ty, CUBE + 2)) { acts.push({ type: 'build', imp, tx, ty }); built++; break; }
        }
      }
    }
    return acts;
  }
  /** The floor an imp stands on: its top and how far it reaches left and right (flat enough to walk). */
  supportOf(imp) {
    const below = this.world.touching(imp).filter((o) => o.kind !== 'ball' && o.minY >= imp.maxY - 4 && (o.static || Math.abs(o.a) < 0.12));
    if (!below.length) return null;
    const o = below.reduce((a, b) => (Math.abs(b.x - imp.x) < Math.abs(a.x - imp.x) ? b : a));
    if (o.kind === 'ground') return { top: GROUND_Y, lo: imp.x - 130, hi: imp.x + 80, solid: true };
    return { top: o.minY, lo: o.minX, hi: o.maxX, solid: o.static };
  }
  /** Nothing but air in a square of half-size h at (x, y). */
  clearAt(x, y, h) {
    return !this.world.bodies.some((b) => !b.removed && b.kind !== 'ground' && b.maxX > x - h && b.minX < x + h && b.maxY > y - h && b.minY < y + h);
  }

  /** A snowball hit at (x, y): blocks and imps near it freeze, and frozen blocks that touch weld into a lump. */
  freezeAt(x, y, r, struck) {
    const R = freezeR(r);
    const w = this.world;
    const caught = [];
    for (const b of w.bodies) {
      if (b.static || b.kind === 'ball' || b.removed) continue;
      if (b === struck || nearBody(b, x, y, R)) caught.push(b);
    }
    let imps = 0, blocks = 0;
    for (const b of caught) {
      if (b.kind === 'imp') { if (!b.data.frozen) { this.freezeImp(b, 'snow'); imps++; } }
      else if (b.kind === 'block' && !b.data.frozen) { b.data.frozen = true; b.data.frostAt = this.t; blocks++; }
    }
    // weld: the newly frozen blocks, plus frozen things touching them, into lumps (one per touching group)
    const fresh = caught.filter((b) => b.kind === 'block' || b.kind === 'lump' || (b.kind === 'imp' && b.data.frozen));
    const group = new Set();
    const queue = fresh.filter((b) => b.kind === 'block' && b.data.frozen);
    for (const b of queue) group.add(b);
    while (queue.length) {
      const b = queue.pop();
      for (const o of w.touching(b)) {
        if (group.has(o) || o.static || o.kind === 'ball') continue;
        if (!caught.includes(o)) continue;          // the frost only reaches as far as the hit spreads
        if (isIce(o) || (o.kind === 'imp' && o.data.frozen)) { group.add(o); queue.push(o); }
      }
    }
    const comps = components([...group], w);
    for (const comp of comps) {
      if (comp.length < 2) continue;
      const impsIn = comp.filter((b) => b.kind === 'imp').length + comp.reduce((n, b) => n + (b.data.imps || 0), 0);
      const parts = comp.flatMap((b) => (b.kind === 'lump' ? b.data.parts : [describe(b)]));
      const lump = weld(w, comp, { kind: 'lump', density: 1, friction: 0.3, data: { frozen: true, imps: impsIn, frostAt: this.t, parts } });
      lump.angDamp = 0.3;
      lump.wake();
    }
    this.events.push({ type: 'freeze', x, y, R, imps, blocks });
  }
  freezeImp(b, how) {
    b.data.frozen = true; b.data.frostAt = this.t; b.data.how = how;
    b.angDamp = 0.3;
    this.events.push({ type: 'impFreeze', x: b.x, y: b.y, how, body: b });
  }
  /** Ice breaks into shards: the body is gone, an imp frozen inside shatters into snow. */
  shatter(b, why) {
    const parts = b.kind === 'lump' ? b.data.parts.map((p) => partWorld(b, p)) : [describe(b)];
    const imps = b.kind === 'lump' ? (b.data.imps || 0) : b.kind === 'imp' ? 1 : 0;
    this.world.remove(b);
    for (const o of this.world.bodies) if (!o.static) o.wake();
    this.events.push({ type: 'shatter', x: b.x, y: b.y, parts, imps, why, vx: b.vx, vy: b.vy });
  }
  /** A plank snaps in two. */
  snap(b) {
    const s = b.shapes[0], hx = s.hx / 2, c = Math.cos(b.a), sn = Math.sin(b.a);
    this.world.remove(b);
    for (const k of [-1, 1]) {
      const n = this.addBlock(b.x + c * hx * k, b.y + sn * hx * k, hx - 1, s.hy, b.data.mat, b.a);
      n.vx = b.vx + k * 30 * -sn; n.vy = b.vy; n.w = b.w + k * 1.5; n.data.frozen = b.data.frozen; n.data.cracks = 1;
    }
    this.events.push({ type: 'snap', x: b.x, y: b.y });
  }
  /** A simple picture of the level for tests and the checker. */
  snapshot() {
    return this.world.bodies.filter((b) => !b.static).map((b) => ({ kind: b.kind, x: b.x, y: b.y, a: b.a, frozen: !!b.data.frozen }));
  }
}

export const isIce = (b) => !!b && !b.static && b.data?.frozen && (b.kind === 'block' || b.kind === 'lump' || b.kind === 'imp');

function nearBody(b, x, y, R) {
  for (const s of b.shapes) {
    if (s.type === 'circle') { if (Math.hypot(s.cx - x, s.cy - y) <= R + s.r) return true; continue; }
    // distance from the point to the box (in the box's own frame)
    const cx = (s.v[0].x + s.v[2].x) / 2, cy = (s.v[0].y + s.v[2].y) / 2;
    const ux = s.v[0].x - s.v[1].x, uy = s.v[0].y - s.v[1].y, ul = Math.hypot(ux, uy) || 1;
    const lx = ((x - cx) * ux + (y - cy) * uy) / ul, ly = (-(x - cx) * uy + (y - cy) * ux) / ul;
    const dx = Math.max(0, Math.abs(lx) - s.hx), dy = Math.max(0, Math.abs(ly) - s.hy);
    if (Math.hypot(dx, dy) <= R) return true;
  }
  return false;
}
function components(list, w) {
  const left = new Set(list), out = [];
  while (left.size) {
    const first = left.values().next().value; left.delete(first);
    const comp = [first], q = [first];
    while (q.length) { const b = q.pop(); for (const o of w.touching(b)) if (left.has(o)) { left.delete(o); comp.push(o); q.push(o); } }
    out.push(comp);
  }
  return out;
}
// what a block or imp is (for drawing the parts of a lump and the shards of a shatter); ref is the
// body it was, which the lump's shapes remember (physics.js weld tags each shape with where it came from)
function describe(b) {
  const s = b.shapes[0];
  return { ref: b, kind: b.kind, mat: b.data.mat, hx: s.hx ?? s.r, hy: s.hy ?? s.r, x: b.x, y: b.y, a: b.a, seed: b.data.seed || 0 };
}
/** Where a lump's part is now. */
export function partWorld(lump, p) {
  const sh = lump.shapes.find((s) => s.tag?.from === p.ref);
  if (!sh) return { ...p };
  const c = Math.cos(lump.a), s = Math.sin(lump.a);
  return { ...p, x: lump.x + c * sh.ox - s * sh.oy, y: lump.y + s * sh.ox + c * sh.oy, a: lump.a + sh.oa };
}

/** What a snowball fired with this aim would hit first (no physics: its arc against today's shapes). */
export function traceShot(sim, angle, pull, r, tmax = 3) {
  for (let t = 0; t < tmax; t += 1 / 240) {
    const p = Sim.path(angle, pull, r, t);
    if (p.y + r >= GROUND_Y) return { body: null, ground: true, x: p.x, y: p.y, t };
    for (const b of sim.world.bodies) {
      if (b.kind === 'ball' || b.kind === 'ground') continue;
      if (p.x + r < b.minX || p.x - r > b.maxX || p.y + r < b.minY || p.y - r > b.maxY) continue;
      if (nearBody(b, p.x, p.y, r)) return { body: b, x: p.x, y: p.y, t };
    }
    if (p.x > FIELD_W + 300) return { body: null, x: p.x, y: p.y, t };
  }
  return { body: null };
}

/** Aim at a point: the angle that lands a snowball of radius r there at this pull (low or high arc). */
export function aimAt(tx, ty, pull, r, high = false) {
  const v = pull * vmaxFor(r), g = 980, dx = tx - LAUNCH.x, h = LAUNCH.y - ty;
  if (dx <= 0) return null;
  const disc = v ** 4 - g * (g * dx * dx + 2 * h * v * v);
  if (disc < 0) return null;
  const tan = (v * v + (high ? 1 : -1) * Math.sqrt(disc)) / (g * dx);
  return Math.atan(tan);
}
