// Benchmark contract for Dock Master (see tools/bench.mjs). The bot is a traffic controller with
// the shared player model (tools/lib/player.mjs): it routes each ship to its bay once it has
// noticed it, steering round the station hull the way a player draws round it, and it looks ahead
// for ships about to meet and redraws one of them (a dog-leg either side, or a wide loop to wait).
// Every route takes a moment to draw, so a busy sky overloads a slower controller. A less skilled
// controller notices ships later, draws more slowly, looks less far ahead, misses some conflicts
// and now and then sends a ship to the wrong bay. The mistake: two drifting
// ships put on a collision course.
import { CX, CY, STATION_R, BAY_R, W, H, WRAP, stepShip, atBay } from './world.js';
import { player, ready, slips, notices, aimNoise } from '../../tools/lib/player.mjs';

const bayFor = (g, sh) => g.bays.find((b) => b.color === sh.color);
const RING = STATION_R + BAY_R * 2 + 24;
const HORIZON = 5;           // seconds the expert looks ahead for ships about to meet
const SIM_DT = 1 / 20;
const MARGIN = 10;           // px of clear space the controller wants between hulls

/** Straight to the bay mouth, or round the hull on a ring outside the bays when the line hits it. */
function routeFrom(x, y, b, r) {
  const dx = b.mx - x, dy = b.my - y;
  const k = Math.max(0, Math.min(1, ((CX - x) * dx + (CY - y) * dy) / (dx * dx + dy * dy || 1)));
  if (Math.hypot(x + dx * k - CX, y + dy * k - CY) > STATION_R + r + 6) return [{ x: b.mx, y: b.my }];
  const a = Math.atan2(y - CY, x - CX);
  let d = b.a - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(d) / 0.35)), pts = [];
  for (let i = 0; i <= n; i++) { const t = a + (d * i) / n; pts.push({ x: CX + Math.cos(t) * RING, y: CY + Math.sin(t) * RING }); }
  pts.push({ x: b.mx, y: b.my });
  return pts;
}
const routeTo = (sh, b) => routeFrom(sh.x, sh.y, b, sh.r);
const inside = (p) => ({ x: Math.max(20, Math.min(W - 20, p.x)), y: Math.max(20, Math.min(H - 20, p.y)) });

/** Fly copies of every ship forward; the closest two hulls come (gap in px, the pair, and when). */
function closest(g, ships, horizon) {
  const sim = ships.map((sh) => ({ ref: sh, x: sh.x, y: sh.y, vx: sh.vx, vy: sh.vy, r: sh.r, color: sh.color, path: sh.path.map((p) => ({ ...p })), gone: false }));
  let best = { gap: Infinity, a: null, b: null, t: 0 };
  for (let t = 0; t <= horizon; t += SIM_DT) {
    for (let i = 0; i < sim.length; i++) for (let j = i + 1; j < sim.length; j++) {
      const a = sim[i], c = sim[j];
      if (a.gone || c.gone) continue;
      const gap = Math.hypot(a.x - c.x, a.y - c.y) - a.r - c.r;
      if (gap < best.gap) best = { gap, a: a.ref, b: c.ref, t };
    }
    if (best.gap < 0) break;
    for (const s of sim) {
      if (s.gone) continue;
      stepShip(s, g.spec, SIM_DT);
      if (!s.path.length && g.bays.some((b) => b.color === s.color && atBay(s, b))) s.gone = true;   // docked
    }
  }
  return best;
}

/** Redraw one ship so the pair stops meeting: try dog-legs either side and a wide waiting loop. */
function resolve(g, sh, other, horizon) {
  const bay = sh._bay || bayFor(g, sh), keep = sh.path;
  const hx = sh.vx, hy = sh.vy, n = Math.hypot(hx, hy) || 1, px = -hy / n, py = hx / n;
  const out = Math.atan2(sh.y - CY, sh.x - CX);
  const options = [keep, routeTo(sh, bay)];
  for (const side of [-1, 1]) for (const d of [60, 110]) {
    const w = inside({ x: sh.x + (hx / n) * 50 + px * side * d, y: sh.y + (hy / n) * 50 + py * side * d });
    options.push([w, ...routeFrom(w.x, w.y, bay, sh.r)]);
  }
  for (const side of [-1, 1]) {      // a loop out and round before going in: waits for the other ship to pass
    const a1 = out + side * 0.6, far = RING + 120;
    const w1 = inside({ x: CX + Math.cos(out) * far, y: CY + Math.sin(out) * far }), w2 = inside({ x: CX + Math.cos(a1) * far, y: CY + Math.sin(a1) * far });
    options.push([w1, w2, ...routeFrom(w2.x, w2.y, bay, sh.r)]);
  }
  let pick = null, pickGap = -Infinity;
  for (const route of options) {
    sh.path = route.map((p) => ({ ...p }));
    const c = closest(g, g.ships.filter((s) => !s.dock), horizon);
    const gap = c.gap >= MARGIN ? MARGIN + 1 - route.length * 0.01 : c.gap;   // safe enough: prefer the simpler route
    if (gap > pickGap) { pickGap = gap; pick = route; }
  }
  sh.path = (pick || keep).map((p) => ({ ...p }));
}

export default {
  levels: 20,
  curveSeeds: 12,                      // ship spawns differ every run (10 Dec 2026)
  band: { hi: 0.6, why: 'owner, 9 Dec 2026: more and faster ships late barely matter; the average controller\'s lost lives come mostly from sending a ship to the wrong bay now and then' },
  approved: { climb: { why: 'owner, 11 Dec 2026: approved up to 60%, so a gentle ending fits' } },
  limit: (level) => 120 + level * 12,
  stuck: 45,
  progress: (g) => g.docked,

  invariants(g) {
    if (g.docked > g.spec.quota && !g.bonus) return `docked ${g.docked} is over the quota ${g.spec.quota}`;
    for (const sh of g.ships) {
      if (!Number.isFinite(sh.x) || !Number.isFinite(sh.y)) return 'a ship position is not a number';
      if (sh.x < -WRAP - 20 || sh.x > W + WRAP + 20 || sh.y < -WRAP - 20 || sh.y > H + WRAP + 20) return `a ship drifted out of the world at (${sh.x.toFixed(0)}, ${sh.y.toFixed(0)})`;
    }
    if (new Set(g.bays.map((b) => b.color)).size !== g.bays.length) return 'two bays share a colour';
    return null;
  },

  bot(g, s, b) {
    const P = player(b), m = b.mem;
    if (m.busy != null && b.t < m.busy) return;                                     // still drawing the last route
    if (!ready(b, 'look') || (m.lastLook != null && b.t - m.lastLook < 0.1)) return;   // even the expert looks ~10 times a second
    m.lastLook = b.t;
    const stroke = () => { m.busy = b.t + 0.2 + 2.4 * P.every; };                   // a route takes a moment to draw
    const live = g.ships.filter((sh) => !sh.dock);
    // new ships, and ships whose bay just traded colours, get a route once noticed
    for (const sh of live) {
      sh._seen ??= b.t;
      const stale = sh.path.length && sh._bay && sh._bay.color !== sh.color;
      if ((sh.path.length && !stale) || b.t - sh._seen < P.react) continue;
      let bay = bayFor(g, sh);
      if (slips(b)) bay = g.bays[Math.floor(b.rand() * g.bays.length)];     // a misread
      sh._bay = bay;
      // a drawn line is off by the aim spread over the bay mouth's catch radius (a line that ends
      // outside it leaves the ship drifting past, to be routed again)
      sh.path = routeTo(sh, bay).map((q) => ({ x: q.x + aimNoise(b, BAY_R * 0.9), y: q.y + aimNoise(b, BAY_R * 0.9) }));
      stroke();
      return;                                                               // one stroke per look
    }
    // ships about to meet: redraw one of them (if the controller spots it)
    const horizon = HORIZON * P.look;
    const c = closest(g, live, horizon);
    if (c.gap < MARGIN && c.a && notices(b)) {
      const mover = (c.a.path.length ? 1 : 0) <= (c.b.path.length ? 1 : 0) ? c.a : c.b;   // redraw a drifting one first
      resolve(g, mover, mover === c.a ? c.b : c.a, horizon);
      stroke();
    }
  },

  mistake(g) {
    const free = g.ships.filter((sh) => !sh.dock);
    if (free.length < 2) return false;
    const [a, c] = free;
    a.path = []; c.path = [{ x: a.x, y: a.y }];             // steer one straight into the other
    c.x = a.x + 30; c.y = a.y;
    return true;
  },
};
