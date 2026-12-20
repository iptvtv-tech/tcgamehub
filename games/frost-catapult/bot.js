// ─────────────────────────────────────────────────────────────
//  FROST CATAPULT · THE BOT'S PLAN
//  How a player who knows the game picks a shot: freeze an imp it can reach, shatter ice that
//  holds imps up, or freeze the block under an imp so the next shot can shatter it. Shared by the
//  benchmark (bench.mjs), the level checker (check.mjs) and the tests. It only looks at what a
//  player can see, and aims through traceShot (the arc against the blocks as they stand).
// ─────────────────────────────────────────────────────────────
import { aimAt, traceShot, isIce, ROLL_MIN, ROLL_MAX, GROUND_Y } from './world.js';

const SIZES = [ROLL_MIN, 12, ROLL_MAX];
const PULLS = [0.7, 0.8, 0.9, 1];

/** Candidate targets, best first: { body, x, y, why }. */
export function targets(sim) {
  const w = sim.world, out = [];
  const live = sim.liveImps();
  // 1. an imp itself
  for (const imp of live) out.push({ body: imp, x: imp.x, y: imp.y, why: 'imp', score: 100 - imp.y * 0.01 });
  // 2. ice that an imp stands on or is boxed in by: shatter it
  for (const b of w.bodies) {
    if (!isIce(b) || b.kind === 'imp') continue;
    const holds = live.filter((im) => supports(b, im)).length;
    if (holds) out.push({ body: b, x: b.x, y: b.y, why: 'shatter', score: 60 + holds * 10 });
  }
  // 3. a wooden block under or beside an imp: freeze it (the next shot shatters it)
  for (const b of w.bodies) {
    if (b.kind !== 'block' || b.data.frozen) continue;
    const holds = live.filter((im) => supports(b, im)).length;
    if (holds) out.push({ body: b, x: b.x, y: b.y, why: 'freeze', score: 30 + holds * 8 - Math.abs(b.y - GROUND_Y) * 0.01 });
  }
  return out.sort((a, b) => b.score - a.score);
}
// does block b hold imp im up (under it, or a post right beside it)?
function supports(b, im) {
  const overlapX = b.maxX > im.minX - 6 && b.minX < im.maxX + 6;
  const below = b.minY >= im.maxY - 4 && b.minY < im.maxY + 180;
  const beside = Math.abs(b.y - im.y) < 60 && Math.abs(b.x - im.x) < 80;
  return (overlapX && below) || beside;
}

/** Shots that reach a target first: up to `perTarget` for each target, best targets first. */
export function candidates(sim, { perTarget = 2, maxTargets = 6, sizes = SIZES, pulls = PULLS } = {}) {
  const out = [];
  let n = 0;
  for (const tg of targets(sim)) {
    if (n >= maxTargets) break;
    const found = [];
    for (const r of sizes) for (const pull of pulls) for (const high of [false, true]) {
      const angle = aimAt(tg.x, tg.y, pull, r, high);
      if (angle == null || angle < -0.6 || angle > 1.45) continue;
      const tr = traceShot(sim, angle, pull, r);
      if (tr.body !== tg.body) continue;
      // big snowballs for freezing (more frost, a harder knock), middling ones to pick off an imp
      const pref = (tg.why === 'imp' ? -Math.abs(r - 11) : r) + (high ? -1 : 0) - pull;
      found.push({ angle, pull, r, target: tg, hit: tr, pref });
    }
    if (!found.length) continue;
    found.sort((a, b) => b.pref - a.pref);
    // two different snowballs for each target where there are
    const picked = [found[0]];
    const other = found.find((f) => f.r !== found[0].r) || found[1];
    if (other && perTarget > 1) picked.push(other);
    out.push(...picked);
    n++;
  }
  return out;
}
/** The first shot that reaches the best target. */
export function planShot(sim, opts = {}) { return candidates(sim, { perTarget: 1, maxTargets: 1, ...opts })[0] || candidates(sim, { perTarget: 1, maxTargets: 99, ...opts })[0] || fallback(sim); }

/** Nothing reachable on the list: hit whatever the arc meets nearest the imps. */
export function fallback(sim) {
  const live = sim.liveImps();
  if (!live.length) return null;
  let best = null;
  for (const r of SIZES) for (const pull of PULLS) for (let a = -0.3; a < 1.4; a += 0.04) {
    const tr = traceShot(sim, a, pull, r);
    if (!tr.body) continue;
    const d = Math.min(...live.map((im) => Math.hypot(im.x - tr.x, im.y - tr.y)));
    if (!best || d < best.d) best = { angle: a, pull, r, target: { body: tr.body, x: tr.x, y: tr.y, why: 'near' }, hit: tr, d };
  }
  return best;
}
/** How good the level looks after a shot: imps frozen, imps knocked down, ice ready to shatter under imps. */
export function judge(sim) {
  let v = sim.frozenCount() * 100;
  const live = sim.liveImps();
  for (const im of live) {
    v += Math.min(40, (im.y - 200) * 0.08);                      // lower is better (nearer to falling off)
    for (const b of sim.world.bodies) if (isIce(b) && b.kind !== 'imp' && supports(b, im)) { v += 18; break; }
  }
  return v;
}
/** Try shots out on copies of the level and take the best: { shot, score }. */
export function lookAhead(sim, list, horizon = 3) {
  let best = null;
  for (const shot of list) {
    const c = sim.clone();
    c.fire(shot.angle, shot.pull, shot.r);
    let t = 0;
    while (t < horizon && !(t > 0.5 && c.settled())) { c.step(1 / 60); t += 1 / 60; }
    // and the imps' answer to it (their fire can thaw what the shot froze)
    while (t < horizon + 4 && c.turnPending() && !c.won()) { c.step(1 / 60); t += 1 / 60; }
    const score = judge(c) + (c.won() ? 1000 : 0);
    if (!best || score > best.score) best = { shot, score, won: c.won() };
  }
  return best;
}

/** The margin of an aim, in radians: how far the angle can be off and still hit the target. */
export function aimMargin(sim, shot) {
  const b = shot.target.body;
  let lo = 0, hi = 0;
  for (const d of [0.005, 0.01, 0.02, 0.04, 0.08]) { if (traceShot(sim, shot.angle + d, shot.pull, shot.r).body === b) hi = d; else break; }
  for (const d of [0.005, 0.01, 0.02, 0.04, 0.08]) { if (traceShot(sim, shot.angle - d, shot.pull, shot.r).body === b) lo = d; else break; }
  return Math.max(0.004, (lo + hi) / 2);
}
export { SIZES };
