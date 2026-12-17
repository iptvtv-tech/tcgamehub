// ─────────────────────────────────────────────────────────────
//  POOL — the computer player (8-Ball and 9-Ball). It looks at every legal ball and pocket, keeps the
//  shots with a clear path (cue ball to the "ghost ball" spot, object ball to the pocket), plays the most
//  promising ones through the real physics at a few speeds, and picks the one that pots and leaves the
//  best next shot. With nothing to pot it plays safe: a legal hit that leaves the opponent the least.
//  Then it misses like a person: Easy wobbles a degree or two, Medium a little, Hard hardly at all.
//
//  plan(game, level, rnd) → a shot { dx, dy, power, top, side, place, call } (rules.js playShot plays it)
// ─────────────────────────────────────────────────────────────
import { POOL, pathClear, freeSpot } from './physics.js';
import { targets, playShot, onTheEight, canPlace } from './rules.js';

const { R, W, H, POCKET_AIM, HEAD_X } = POOL;
export const LEVELS = {
  easy:   { wobble: 1.7, powerJitter: 0.18, look: 3, powers: [45], position: false, safety: 0.3 },
  medium: { wobble: 0.65, powerJitter: 0.1, look: 6, powers: [30, 50, 75], position: true, safety: 0.7 },
  hard:   { wobble: 0.2, powerJitter: 0.04, look: 10, powers: [22, 35, 50, 70, 90], position: true, safety: 1 },
};
const deg = Math.PI / 180;

/** Shots that could pot a legal ball: { t, p, ux, uy (cue's direction), cut (cos of the cut), d1, d2, score } */
export function candidates(g, cue = g.balls.find((b) => b.n === 0)) {
  const out = [];
  for (const t of targets(g)) {
    const b = g.balls.find((x) => x.n === t && x.on);
    if (!b) continue;
    for (let p = 0; p < 6; p++) {
      const aim = POCKET_AIM[p];
      let ex = aim.x - b.x, ey = aim.y - b.y;
      const d2 = Math.sqrt(ex * ex + ey * ey); ex /= d2; ey /= d2;
      // a side pocket takes only balls coming at it fairly square
      if (p === 1 || p === 4) { if (Math.abs(ey) < 0.45) continue; }
      if (!pathClear(g.balls, b.x, b.y, aim.x, aim.y, [t, 0])) continue;
      const gx = b.x - ex * 2 * R, gy = b.y - ey * 2 * R;
      if (!freeSpot(g.balls.filter((x) => x.n !== t), gx, gy, 0) && !(gx > R && gx < W - R && gy > R && gy < H - R)) continue;
      let ux = gx - cue.x, uy = gy - cue.y;
      const d1 = Math.sqrt(ux * ux + uy * uy); if (d1 < 1) continue; ux /= d1; uy /= d1;
      const cut = ux * ex + uy * ey;
      if (cut < 0.25) continue;                              // thinner than ~75°: not a pot
      if (!pathClear(g.balls, cue.x, cue.y, gx, gy, [0, t])) continue;
      // easier: straighter, shorter
      const score = cut * cut * 2 - (d1 + d2) / 2600 - (1 - cut) * d2 / 1500;
      out.push({ t, p, ux, uy, cut, d1, d2, score });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

const toInt = (ux, uy) => ({ dx: Math.round(ux * 10000), dy: Math.round(uy * 10000) });
const rot = (ux, uy, a) => [ux * Math.cos(a) - uy * Math.sin(a), ux * Math.sin(a) + uy * Math.cos(a)];

/** How good a position is for the player at the table: their best pot, roughly. */
function positionValue(g) {
  const c = candidates(g);
  return c.length ? 1 + c[0].score + Math.min(c.length, 4) * 0.1 : 0;
}

/** Where to put the cue ball with ball in hand: behind an easy pot, on a free spot. */
function placeFor(g, level) {
  const best = { v: -Infinity, at: null };
  const tries = [];
  for (const t of targets(g)) {
    const b = g.balls.find((x) => x.n === t && x.on);
    if (!b) continue;
    for (let p = 0; p < 6; p++) {
      const aim = POCKET_AIM[p];
      let ex = aim.x - b.x, ey = aim.y - b.y; const d = Math.sqrt(ex * ex + ey * ey); ex /= d; ey /= d;
      for (const back of [260, 420, 600]) for (const off of [0, 0.15, -0.15]) {
        const [fx, fy] = rot(ex, ey, off);
        tries.push({ x: b.x - fx * (2 * R + back), y: b.y - fy * (2 * R + back) });
      }
    }
  }
  for (let i = 0; i < 40; i++) tries.push({ x: R + 40 + ((i * 97) % 21) / 20 * (W - 2 * R - 80), y: R + 40 + ((i * 53) % 11) / 10 * (H - 2 * R - 80) });
  for (const at of tries) {
    if (!canPlace(g, at.x, at.y)) continue;
    const s = { ...g, balls: g.balls.map((b) => (b.n === 0 ? { ...b, x: at.x, y: at.y, on: true } : b)) };
    const v = positionValue(s);
    if (v > best.v) { best.v = v; best.at = { x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10 }; }
  }
  if (!best.at) {     // the kitchen is crowded: anywhere free behind the line (or on the table)
    for (let x = R + 10; x < W - R; x += 37) for (let y = R + 10; y < H - R; y += 41) if (canPlace(g, x, y)) return { x, y };
  }
  return best.at;
}

/** The computer's shot. rnd: () => 0..1 (its own wobble; Math.random is fine — the shot is sent as numbers). */
export function plan(g, levelName = 'medium', rnd = Math.random) {
  const L = LEVELS[levelName] || LEVELS.medium;
  let place = null, state = g;
  if (g.inHand) {
    place = placeFor(g, L);
    state = { ...g, balls: g.balls.map((b) => (b.n === 0 ? { ...b, x: place.x, y: place.y, on: true } : b)) };
  }
  // the break: hard and straight at the front ball, from a little off centre
  if (g.isBreak) {
    const front = g.balls.filter((b) => b.n > 0).sort((a, b) => a.x - b.x)[0];
    const at = place || { x: HEAD_X - 120, y: H / 2 + 40 };
    const s0 = { ...g, balls: g.balls.map((b) => (b.n === 0 ? { ...b, x: at.x, y: at.y, on: true } : b)) };
    const cue = s0.balls.find((b) => b.n === 0);
    let ux = front.x - cue.x, uy = front.y - cue.y; const d = Math.sqrt(ux * ux + uy * uy); ux /= d; uy /= d;
    [ux, uy] = rot(ux, uy, (rnd() - 0.5) * 0.6 * deg);
    return { ...toInt(ux, uy), power: 100 - Math.floor(rnd() * 8), top: 0, side: 0, place: g.inHand ? at : null, call: null };
  }
  const eight = onTheEight(state);
  const cands = candidates(state).slice(0, L.look);
  let best = null;
  for (const c of cands) {
    for (const power of L.powers) {
      const top = L.position ? (c.cut > 0.97 ? -3 : 2) : 0;
      const shot = { ...toInt(c.ux, c.uy), power, top, side: 0, place, call: eight ? c.p : null };
      const { next, report } = playShot(g, shot);
      let v;
      if (next.over) v = next.over.winner === g.turn ? 1000 : -1000;
      else if (report.foul) v = -50;
      else if (report.keep) v = 100 + (L.position ? positionValue(next) * 30 : 0) + c.score * 10;
      else v = c.score * 5 - 20;                              // a miss that's at least legal
      if (!L.position) v = report.keep ? 100 + c.score * 10 - power / 100 : v;
      if (!best || v > best.v) best = { v, shot };
    }
    if (best && best.v >= 1000) break;
  }
  // nothing to pot: a safe legal hit (better players look for one more carefully)
  if (!best || best.v < 50) {
    const safe = safety(g, place, L, rnd);
    if (safe && (!best || safe.v > best.v)) best = safe;
  }
  if (!best) best = { shot: { ...toInt(1, 0), power: 30, top: 0, side: 0, place, call: eight ? 0 : null } };
  // and the human touch
  const s = best.shot;
  const len = Math.sqrt(s.dx * s.dx + s.dy * s.dy);
  const [ux, uy] = rot(s.dx / len, s.dy / len, gauss(rnd) * L.wobble * deg);
  return { ...s, ...toInt(ux, uy), power: Math.max(1, Math.min(100, Math.round(s.power * (1 + gauss(rnd) * L.powerJitter)))) };
}

/** A legal hit that leaves the least: try a few directions at each legal ball (and some kicks). */
function safety(g, place, L, rnd) {
  const cue = place || g.balls.find((b) => b.n === 0);
  const dirs = [];
  for (const t of targets(g)) {
    const b = g.balls.find((x) => x.n === t && x.on);
    if (!b) continue;
    let ux = b.x - cue.x, uy = b.y - cue.y; const d = Math.sqrt(ux * ux + uy * uy); ux /= d; uy /= d;
    for (const off of [0, 0.25, -0.25, 0.45, -0.45]) dirs.push(rot(ux, uy, Math.asin(Math.min(1, off * 2 * R / d * 2))));
  }
  const n = Math.round(6 + 20 * L.safety);
  for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI + rnd() * 0.1; dirs.push([Math.cos(a), Math.sin(a)]); }
  let best = null;
  const eight = onTheEight(g);
  for (const [ux, uy] of dirs) for (const power of [20, 35, 55]) {
    const shot = { ...toInt(ux, uy), power, top: 0, side: 0, place, call: eight ? 0 : null };
    const { next, report } = playShot(g, shot);
    let v;
    if (next.over) v = next.over.winner === g.turn ? 1000 : -1000;
    else if (report.foul) v = -60 - rnd();
    else if (report.keep) v = 100;
    else v = 20 - positionValue(next) * 15 * L.safety + rnd();
    if (!best || v > best.v) best = { v, shot };
  }
  return best;
}
function gauss(rnd) { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / 1.2; }
