// ─────────────────────────────────────────────────────────────
//  POOL — the table and the balls (8-Ball and 9-Ball on the Classics shelf).
//
//  Millimetres and seconds, seen from above: the playing surface runs x 0…W (the long side) and
//  y 0…H, measured between the cushion noses. Six pockets, cushions as straight segments (their ends
//  are the rounded points of the pocket jaws), a ball falls once its centre is inside a pocket's circle.
//
//  The same shot must end the same way in every browser (online, both players replay the shots), so the
//  simulation uses only + − × ÷ and Math.sqrt (exactly rounded everywhere), a fixed step of 1 ms, and a
//  fixed order for everything. No Math.sin/cos/hypot/random in here: a shot's direction comes in as a
//  whole-number vector (see shotFrom()).
//
//  Each ball keeps its own velocity (vx, vy) and the speed its surface turns at (sx, sy: "roll"): rolling
//  freely they are equal; hit above or below centre they differ and the cloth drags them together
//  (follow and draw come out of that by themselves, after a ball-to-ball hit hands the forward speed on).
//  sz is side spin, which only bends the ball off a cushion.
// ─────────────────────────────────────────────────────────────

/**
 * A table: its playing surface (W × H), ball radius R and the pockets. kind 'pool' is an 8-foot pool
 * table; 'snooker' a full-size snooker table (12 ft, smaller balls, tighter rounded pockets).
 * cj / sj: where the cushions stop either side of a corner / middle pocket; jaw: how the jaw
 * facings run into the pocket; pr: a pocket's circle (a ball whose centre gets inside it drops).
 */
export function makeTable(kind = 'pool') {
  const t = kind === 'snooker'
    ? { kind, W: 3569, H: 1778, R: 26.25, cj: 72, sj: 54, cornerJaw: 36, sideIn: 4, sideDepth: 40, pr: 44, cornerOff: 10, sideOff: 28 }
    : { kind, W: 2240, H: 1120, R: 28.6, cj: 84, sj: 64, cornerJaw: 42, sideIn: 9, sideDepth: 46, pr: 50, cornerOff: 12, sideOff: 30 };
  const { W, H, cj, sj, cornerJaw: cjw, sideIn, sideDepth, pr, cornerOff: co, sideOff: so } = t;
  t.POCKETS = [
    { x: -co, y: -co, r: pr, corner: true }, { x: W / 2, y: -so, r: pr }, { x: W + co, y: -co, r: pr, corner: true },
    { x: -co, y: H + co, r: pr, corner: true }, { x: W / 2, y: H + so, r: pr }, { x: W + co, y: H + co, r: pr, corner: true },
  ];
  const a = cj / 6;
  t.POCKET_AIM = [{ x: a, y: a }, { x: W / 2, y: -8 }, { x: W - a, y: a }, { x: a, y: H - a }, { x: W / 2, y: H + 8 }, { x: W - a, y: H - a }];
  const s = [], seg = (x1, y1, x2, y2) => s.push([x1, y1, x2, y2]);
  for (const y of [0, H]) {
    const out = y === 0 ? -1 : 1;
    seg(cj, y, W / 2 - sj, y); seg(W / 2 + sj, y, W - cj, y);
    seg(cj, y, cj - cjw, y + out * cjw); seg(W - cj, y, W - cj + cjw, y + out * cjw);
    seg(W / 2 - sj, y, W / 2 - sj + sideIn, y + out * sideDepth); seg(W / 2 + sj, y, W / 2 + sj - sideIn, y + out * sideDepth);
  }
  for (const x of [0, W]) {
    const out = x === 0 ? -1 : 1;
    seg(x, cj, x, H - cj);
    seg(x, cj, x + out * cjw, cj - cjw); seg(x, H - cj, x + out * cjw, H - cj + cjw);
  }
  t.RAILS = s;
  t.HEAD_X = kind === 'snooker' ? 737 : W / 4;            // the head string / the baulk line
  t.FOOT = { x: W * 3 / 4, y: H / 2 };
  if (kind === 'snooker') {
    // the baulk line, the D (a half circle on the baulk side of it) and the six colours' spots
    t.D = 292;
    t.SPOTS = { yellow: { x: 737, y: H / 2 + 292 }, green: { x: 737, y: H / 2 - 292 }, brown: { x: 737, y: H / 2 },
      blue: { x: W / 2, y: H / 2 }, pink: { x: (W / 2 + W) / 2, y: H / 2 }, black: { x: W - 324, y: H / 2 } };
  }
  return t;
}
export const POOL = makeTable('pool');
export const SNOOKER = makeTable('snooker');
export const { W, H, R, POCKETS, POCKET_AIM, RAILS, HEAD_X, FOOT } = POOL;
export const DT = 0.001;                  // one simulation step (s)
export const MAX_SPEED = 8500;            // the hardest shot (mm/s)

const SLIDE = 1960;                       // sliding friction (mm/s²): μ 0.2
const ROLL = 150, DRAG = 0.07;            // rolling resistance (mm/s²) and a little more the faster it goes
const SPIN_DECAY = 900;                   // side spin wears off (mm/s² of surface speed)
const E_BALL = 0.94, E_RAIL = 0.78;       // how lively balls and cushions are
const SIDE_GRIP = 0.32;                   // how much side spin bends a ball off a cushion

export const ball = (n, x, y) => ({ n, x, y, vx: 0, vy: 0, sx: 0, sy: 0, sz: 0, on: true });
export const cloneBalls = (balls) => balls.map((b) => ({ ...b }));

/**
 * A shot as sent between browsers: a direction as a whole-number vector (dx, dy, up to ±10000), power
 * 1–100, where the tip meets the cue ball (top −10…10: below/above centre; side −10…10: left/right).
 */
export function shotFrom({ dx, dy, power, top = 0, side = 0 }) {
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const p = Math.max(1, Math.min(100, power)) / 100;
  const speed = MAX_SPEED * p * (0.35 + 0.65 * p);    // fine control at the soft end
  return { ux: dx / len, uy: dy / len, speed, top: Math.max(-10, Math.min(10, top)) / 10, side: Math.max(-10, Math.min(10, side)) / 10 };
}

/**
 * One shot played out. new Sim(balls, shot) copies the balls; step(n) runs n milliseconds; done once
 * everything has stopped (or a ball dropped and the rest are still). events: what happened, in order —
 *   { t, type: 'hit', a, b, speed }   two balls met (a is the faster)
 *   { t, type: 'rail', n, speed }     a ball came off a cushion
 *   { t, type: 'pot', n, pocket }     a ball dropped
 */
export class Sim {
  constructor(balls, shot, table = POOL) {
    this.balls = cloneBalls(balls); this.tb = table;
    this.t = 0; this.events = []; this.done = false;
    const cue = this.balls.find((b) => b.n === 0);
    if (shot && cue?.on) {
      const s = shotFrom(shot);
      cue.vx = s.ux * s.speed; cue.vy = s.uy * s.speed;
      cue.sx = cue.vx * s.top * 1.25; cue.sy = cue.vy * s.top * 1.25;
      cue.sz = s.speed * s.side * 0.5;
    }
  }
  /** Run up to n steps (1 ms each); returns how many ran. */
  step(n = 1) {
    let k = 0;
    for (; k < n && !this.done; k++) this.tick();
    return k;
  }
  /** Play the shot to the end (a minute of table time at most). */
  run() { this.step(60000); this.done = true; for (const b of this.balls) stop(b); return this; }

  tick() {
    const bs = this.balls, t = this.t, { R, W, H, RAILS, POCKETS } = this.tb;
    let moving = false;
    // 1. the cloth: sliding friction until the ball rolls, then rolling resistance
    for (const b of bs) {
      if (!b.on) continue;
      if (b.vx === 0 && b.vy === 0 && b.sx === 0 && b.sy === 0 && b.sz === 0) continue;
      moving = true;
      const cx = b.vx - b.sx, cy = b.vy - b.sy, c = Math.sqrt(cx * cx + cy * cy);
      if (c > 8) {
        // sliding: friction against the slip; the surface speeds up 5/2 as much (a solid ball)
        let a = SLIDE * DT;
        if (a * 3.5 > c) a = c / 3.5;                    // don't overshoot rolling
        const fx = -cx / c * a, fy = -cy / c * a;
        b.vx += fx; b.vy += fy; b.sx -= fx * 2.5; b.sy -= fy * 2.5;
      } else {
        // rolling: velocity and roll the same (settling any last slip as the cloth would), slowing together
        if (c > 0) { b.vx = (b.vx + 0.4 * b.sx) / 1.4; b.vy = (b.vy + 0.4 * b.sy) / 1.4; }
        const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        const dv = (ROLL + DRAG * v) * DT;
        if (v <= dv || v < 4) { b.vx = 0; b.vy = 0; }
        else { b.vx -= b.vx / v * dv; b.vy -= b.vy / v * dv; }
        b.sx = b.vx; b.sy = b.vy;
      }
      if (b.sz !== 0) { const d = SPIN_DECAY * DT; b.sz = b.sz > d ? b.sz - d : b.sz < -d ? b.sz + d : 0; }
      b.x += b.vx * DT; b.y += b.vy * DT;
    }
    // 2. balls meeting (each pair in a fixed order; again while any pair still closes, up to 6 passes,
    //    so a pack of touching balls shares a hit out as it really does rather than as a row of marbles)
    for (let pass = 0; pass < 6; pass++) {
      let any = false;
      for (let i = 0; i < bs.length; i++) {
        const a = bs[i];
        if (!a.on) continue;
        for (let j = i + 1; j < bs.length; j++) {
          const b = bs[j];
          if (!b.on) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
          if (d2 >= 4 * R * R || d2 === 0) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
          const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;      // closing speed along the line of centres
          if (pass === 0) {                                          // push apart so they just touch
            const push = (2 * R - d) / 2;
            a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
          }
          if (rel <= 0) continue;
          const jn = rel * (1 + E_BALL) / 2;
          a.vx -= jn * nx; a.vy -= jn * ny; b.vx += jn * nx; b.vy += jn * ny;
          if (rel > 2) {
            const fast = (a.vx * a.vx + a.vy * a.vy) >= (b.vx * b.vx + b.vy * b.vy);
            this.events.push({ t, type: 'hit', a: fast ? a.n : b.n, b: fast ? b.n : a.n, speed: rel });
          }
          any = true; moving = true;
        }
      }
      if (!any) break;
    }
    // 3. cushions and pockets
    for (const b of bs) {
      if (!b.on) continue;
      if (b.vx === 0 && b.vy === 0) continue;
      for (const [x1, y1, x2, y2] of RAILS) {
        const ex = x2 - x1, ey = y2 - y1, len2 = ex * ex + ey * ey;
        let u = ((b.x - x1) * ex + (b.y - y1) * ey) / len2;
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        const px = x1 + ex * u, py = y1 + ey * u;
        const dx = b.x - px, dy = b.y - py, d2 = dx * dx + dy * dy;
        if (d2 >= R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
        const vn = b.vx * nx + b.vy * ny;
        b.x += nx * (R - d); b.y += ny * (R - d);
        if (vn >= 0) continue;
        const tx = -ny, ty = nx;
        b.vx -= (1 + E_RAIL) * vn * nx; b.vy -= (1 + E_RAIL) * vn * ny;
        // side spin bends it off the cushion, and the cushion takes most of it
        const k = b.sz * SIDE_GRIP * (-vn) / (Math.sqrt(b.vx * b.vx + b.vy * b.vy) + 400);
        b.vx -= tx * k; b.vy -= ty * k; b.sz *= 0.55;
        // the roll's part into the cushion turns round (and loses some)
        const sn = b.sx * nx + b.sy * ny;
        b.sx -= 1.5 * sn * nx; b.sy -= 1.5 * sn * ny;
        this.events.push({ t, type: 'rail', n: b.n, speed: -vn });
      }
      for (let p = 0; p < POCKETS.length; p++) {
        const q = POCKETS[p], dx = b.x - q.x, dy = b.y - q.y;
        if (dx * dx + dy * dy < q.r * q.r) { drop(b); this.events.push({ t, type: 'pot', n: b.n, pocket: p }); break; }
      }
      // a ball that somehow got past the jaws still drops (into the nearest pocket)
      if (b.on && (b.x < -70 || b.x > W + 70 || b.y < -70 || b.y > H + 70)) {
        let best = 0, bd = Infinity;
        for (let p = 0; p < POCKETS.length; p++) { const dx = b.x - POCKETS[p].x, dy = b.y - POCKETS[p].y, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = p; } }
        drop(b); this.events.push({ t, type: 'pot', n: b.n, pocket: best });
      }
    }
    this.t++;
    if (!moving) this.done = true;
  }
}
function drop(b) { b.on = false; stop(b); }
function stop(b) { b.vx = 0; b.vy = 0; b.sx = 0; b.sy = 0; b.sz = 0; }

/** Is (x, y) a free place for a ball: on the cloth, clear of the cushions, pockets and every other ball? */
export function freeSpot(balls, x, y, skip = 0, tb = POOL) {
  const { R, W, H, POCKETS } = tb;
  if (!(x >= R && x <= W - R && y >= R && y <= H - R)) return false;
  for (const q of POCKETS) { const dx = x - q.x, dy = y - q.y; if (dx * dx + dy * dy < (q.r + R + 6) * (q.r + R + 6)) return false; }
  for (const b of balls) { if (!b.on || b.n === skip) continue; const dx = x - b.x, dy = y - b.y; if (dx * dx + dy * dy < 4 * R * R + 1) return false; }
  return true;
}

/** A spot for a ball that comes back onto the table: the foot spot, or the nearest free place behind it. */
export function spotBall(balls, n, tb = POOL, spot = tb.FOOT) {
  const { R, W } = tb, FOOT = spot;
  const b = balls.find((x) => x.n === n);
  for (let k = 0; k < 200; k++) {
    const x = FOOT.x + k * (2 * R + 1);
    if (x > W - R) break;
    if (freeSpot(balls, x, FOOT.y, n, tb)) { Object.assign(b, ball(n, x, FOOT.y)); return b; }
  }
  for (let k = 1; k < 200; k++) {
    const x = FOOT.x - k * (2 * R + 1);
    if (freeSpot(balls, x, FOOT.y, n, tb)) { Object.assign(b, ball(n, x, FOOT.y)); return b; }
  }
  return b;
}

/**
 * The balls racked for a game (seed: which tiny imperfections this rack has). order: the object balls front to back, row by row (15 for 8-Ball, a
 * triangle; 9 for 9-Ball, a diamond). The rack touches, with a hair's gap so the break spreads well.
 */
export function rack(order, diamond = false, tb = POOL, seed = 1) {
  const { R, H, HEAD_X, FOOT } = tb;
  const balls = [ball(0, HEAD_X - 120, H / 2)];
  const rows = diamond ? [1, 2, 3, 2, 1] : [1, 2, 3, 4, 5];
  const gap = 2 * R + 1.2, rowDx = gap * 0.8660254037844386;   // √3 / 2
  // no rack is perfect: each ball sits a fraction of a millimetre off (the same for the same seed)
  let r32 = (seed >>> 0) || 1;
  const wobble = () => { r32 ^= r32 << 13; r32 >>>= 0; r32 ^= r32 >>> 17; r32 ^= r32 << 5; r32 >>>= 0; return (r32 % 1001) / 1000 - 0.5; };
  let i = 0;
  rows.forEach((count, r) => {
    for (let k = 0; k < count; k++) {
      const y = H / 2 + (k - (count - 1) / 2) * gap;
      balls.push(ball(order[i++], FOOT.x + r * rowDx + wobble() * 0.8, y + wobble() * 0.8));
    }
  });
  return balls;
}

/** Path clear of balls? A ball of radius R travelling from (x1,y1) to (x2,y2), skipping the given numbers. */
export function pathClear(balls, x1, y1, x2, y2, skip = [], R = POOL.R) {
  const ex = x2 - x1, ey = y2 - y1, len2 = ex * ex + ey * ey;
  if (!len2) return true;
  for (const b of balls) {
    if (!b.on || skip.includes(b.n)) continue;
    let u = ((b.x - x1) * ex + (b.y - y1) * ey) / len2;
    if (u < 0 || u > 1) continue;
    const px = x1 + ex * u - b.x, py = y1 + ey * u - b.y;
    if (px * px + py * py < 4 * R * R - 4) return false;
  }
  return true;
}
