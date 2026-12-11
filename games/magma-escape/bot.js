// ─────────────────────────────────────────────────────────────
//  MAGMA ESCAPE — the test bot, shared by test.mjs and bench.mjs. It plays only through the
//  controls a player has: it holds ◀ ▶ ▲ ▼ (s.hold) and presses SLASH (the game's own press flag).
//
//  Climbing: when it stands still it asks the planner (plan.js) for the best move from exactly
//  where it is, then plays that move frame by frame. Fighting: an ember in reach gets slashed,
//  an ember below it in mid-air gets a jump-stab. A hit or a burn throws it off course; it
//  re-plans once it has landed. Skill follows the shared player model (tools/lib/player.mjs):
//  a less skilled bot takes a moment to read the shaft before each move (reaction + attention),
//  now and then makes a plain wrong move, and slashes an ember only a reaction time (longer when
//  it doesn't notice it at once) plus its timing wobble after it comes into reach. The expert
//  (skill 1) has no limits.
// ─────────────────────────────────────────────────────────────
import { bestMove, macroInput, simMacro, graphFor, distHere, MACROS } from './plan.js';
import { player, gauss, delayed, aimNoise, ready, notices } from '../../tools/lib/player.mjs';
import { TILE, ROCK, MAX_HP, STAGES, stageOf, tileAtPx, halfW, bodyH } from './world.js';
import { bossDazed, PILLAR_HW, G_WINDUP, L_WINDUP, L_FALL_V, WAVE_V, WAVE_LIFE } from './boss.js';

export const newBot = () => ({ mac: null, i: 0, air: false, idle: 0, turn: 0 });

/** One step of play. s = the (headless) shell, b = { skill, rand(), mem } from the benchmark or the test. */
export function botStep(s, b, mem) {
  const g = s.game, sim = g.sim, p = sim.p, m = sim.m;
  if (!mem.bot) mem.bot = newBot();
  const B = mem.bot;
  if (p.dead || sim.done) { s.hold([]); return; }
  if (bossStep(s, b, mem)) return;
  const hw = halfW(p.k), h = bodyH(p.k), P = player(b), rand = () => (b.rand ? b.rand() : 0.5);
  // a threat counts once it has been in reach for the bot's reaction time — three times as long
  // when the bot, busy with the climb, doesn't notice it at once — and the slash itself comes a
  // little late by the bot's timing wobble (a share of the slash's 0.12 s window)
  const seen = (mem.seen ||= new Map()), now = sim.t;
  const react = (q) => {
    if (!seen.has(q)) {
      const late = P.react <= 0 ? 0 : P.react * (rand() < P.notice ? 1 : 3) + Math.abs(b.rand ? gauss(b) : 0) * P.aim * 0.12;
      seen.set(q, now + late);
    }
    return now >= seen.get(q);
  };
  if (seen.size > 64) for (const [q, t] of seen) if (now - t > 5) seen.delete(q);
  // embers within reach: in front, above, or below while in the air
  let slash = false, down = false, faceTo = 0;
  for (const e of sim.embers) {
    if (e.dead || e.state === 'warn') continue;
    const dx = e.x - p.x, dy = e.y - p.y;
    const ahead = Math.sign(dx) === p.face || Math.abs(dx) < 4;
    if (Math.abs(dy) < h + 10 && Math.abs(dx) < hw + 44) { if (!react(e)) continue; if (ahead) slash = true; else faceTo = Math.sign(dx); }
    else if (!p.ground && dy > 0 && dy < 60 && Math.abs(dx) < hw + 12) { if (react(e)) { slash = true; down = true; } }
  }
  for (const q of [...sim.shots, ...sim.rocks]) {
    if (q.dead || q.warn > 0) continue;
    const dx = q.x - p.x, dy = q.y - (p.y - h / 2);
    if (Math.abs(dx) < hw + 40 && Math.abs(dy) < h + 30 && (Math.sign(dx) === p.face || Math.abs(dx) < 10) && react(q)) slash = true;
  }
  if (slash) g.press.slash = true;

  // in the middle of a move: play its next frame (abort if a hit knocked it off course)
  if (B.mac) {
    if (!p.ground) B.air = true;
    const done = B.mac.kind === 'walk' ? (B.i * (1 / 120) >= B.mac.t || B.air) && p.ground && Math.abs(p.vx) < 1 : B.air && p.ground && Math.abs(p.vx) < 1;
    if (p.kbT > 0 || p.inv > 0.9 || done || B.i > 420) B.mac = null;
    else {
      const inp = macroInput(B.mac, B.i, p, B.air);
      const keys = [];
      if (inp.dir < 0) keys.push('left'); if (inp.dir > 0) keys.push('right');
      if (inp.jumpHeld) keys.push('up');
      if (down && !p.ground) keys.push('down');
      s.hold(keys); B.i++;
      return;
    }
  }
  // standing: turn to face an ember behind it, else (once still) pick the next move
  s.hold([]);
  if (faceTo && p.ground) { s.hold([faceTo < 0 ? 'left' : 'right']); return; }
  // thrown off course (a hit, a burn): steer the fall toward the best place to land
  if (!p.ground) {
    if (p.kbT > 0) return;
    if (!B.airT || --B.airT <= 0) {
      B.airT = 12;
      const g = graphFor(m, p.k);
      let best = 0, bd = Infinity;
      for (const d of [-1, 0, 1]) {
        const r = simMacro(m, p, { kind: 'drop', d1: d, d2: d });
        const dd = !r ? Infinity : r.exit ? -1 : g.dist.get(r.node) ?? 999;
        if (dd < bd) { bd = dd; best = d; }
      }
      B.airDir = best;
    }
    s.hold(B.airDir < 0 ? ['left'] : B.airDir > 0 ? ['right'] : []);
    return;
  }
  B.airT = 0;
  if (Math.abs(p.vx) > 1 || p.kbT > 0) return;
  if (B.idle > 0) { B.idle--; return; }
  // the route was planned from the middle of each tile: when nothing gets closer from here, step to the middle
  if (B.center != null) {
    const dx = B.center - p.x;
    if (Math.abs(dx) > 6) { s.hold([dx < 0 ? 'left' : 'right']); return; }
    if (Math.abs(dx) > 0.35) { if (Math.abs(p.vx) < 1) s.hold([dx < 0 ? 'left' : 'right']); return; }
    B.center = null;
  }
  const mv = bestMove(m, p);
  if (mv && mv.d >= distHere(m, p) - 1e-6 && mv.d >= 0) {
    const cx = Math.floor(p.x / TILE) * TILE + TILE / 2;
    if (Math.abs(cx - p.x) > 0.35 && B.lastCenter !== cx) { B.center = cx; B.lastCenter = cx; return; }
  }
  B.lastCenter = null;
  if (!mv) { s.hold([rand() < 0.5 ? 'left' : 'right']); return; }
  // now and then a plain wrong move (a jump that doesn't get it anywhere useful)
  let mac = mv.mac;
  if (P.slip > 0 && rand() < P.slip) {
    const other = MACROS.filter((x) => x !== mac && simMacro(m, p, x));
    if (other.length) mac = other[Math.floor(rand() * other.length)];
  }
  B.mac = mac; B.i = 0; B.air = false;
  B.idle = Math.round((P.react + P.every * (0.5 + rand())) * 120);   // reading the shaft before the next move
}

/** The game's rules, checked after every engine step (lastLava: the lava's height a step ago, or null). */
export function rulesBroken(s, lastLava = null) {
  const g = s.game, sim = g.sim, p = sim.p, m = sim.m;
  for (const v of [p.x, p.y, p.vx, p.vy, p.hp, sim.lava.y]) if (!Number.isFinite(v)) return `a number went NaN (x ${p.x}, y ${p.y}, hp ${p.hp})`;
  if (p.x < 0 || p.x > m.w) return `the Iceman left the shaft (x ${p.x.toFixed(1)})`;
  const hw = halfW(p.k) - 1, h = bodyH(p.k) - 1;
  for (const [x, y] of [[p.x, p.y - 1], [p.x - hw, p.y - 2], [p.x + hw, p.y - 2], [p.x, p.y - h]]) if (tileAtPx(m, x, y) === ROCK) return `the Iceman is inside rock at (${x.toFixed(0)}, ${y.toFixed(0)})`;
  if (p.hp < 0 || p.hp > MAX_HP) return `hp ${p.hp} out of range`;
  if (!STAGES.some((st) => st.k === p.k)) return `size ${p.k} is not a stage`;
  if (!p.dead && STAGES.findIndex((st) => st.k === p.k) > stageOf(p.hp)) return `body bigger (${p.k}) than his hp allows (${p.hp})`;
  if (lastLava != null && sim.lava.y > lastLava + 1e-6) return `the lava sank (${lastLava} → ${sim.lava.y})`;
  const alive = sim.embers.filter((e) => !e.dead).length;
  if (alive > sim.plan.max) return `${alive} embers alive (max ${sim.plan.max})`;
  for (const e of sim.embers) if (!e.dead && e.state !== 'warn' && e.kind !== 'bat' && tileAtPx(m, e.x, e.y - 2) === ROCK) return `${e.kind || 'ember'} ${e.id} inside rock`;
  for (const b of [...sim.shots, ...sim.rocks]) if (!b.dead && !Number.isFinite(b.x + b.y)) return 'a fireball or rock went NaN';
  const B = sim.boss;
  if (B) {
    if (!Number.isFinite(B.x + B.y)) return 'the boss went NaN';
    if (B.hp < 0 || B.hp > B.max) return `boss hp ${B.hp} out of range`;
    if (!B.dead && (B.x < B.x0 - 1 || B.x > B.x1 + 1)) return `the ${B.kind} left the arena (x ${B.x.toFixed(0)})`;
    if (sim.done && !B.dead) return 'out through the vent while the boss lived';
  }
  return null;
}

/**
 * A boss arena while the boss lives: fight on the floor. Returns false once the boss has fallen
 * (then botStep climbs to the vent as usual).
 *   Golem: keep ~150 px away, jump its shockwaves, slash boulders, and when its fists are stuck,
 *          run in and slash.
 *   Drake: stay in the middle, slash fireballs; when it rears up to dive, run away from it (toward
 *          the middle: it always hangs on the wall side); when it lies dazed, run in and slash.
 *   Lord:  the golem's plan, plus: when his shadow stops (locked), run out from under it; when
 *          fire-pillar marks glow, stand in a gap between them.
 */
export function bossStep(s, b, mem) {
  const g = s.game, sim = g.sim, p = sim.p, B = sim.boss;
  if (!B || B.dead) return false;
  const M = (mem.boss ||= { jumpT: 0 });
  if (p.dead || B.state === 'intro') { s.hold([]); return true; }
  const hw = halfW(p.k), h = bodyH(p.k), slow = 1 - (b.skill ?? 1);
  const lo = B.x0 + 22, hi = B.x1 - 22, clampX = (x) => Math.max(lo, Math.min(hi, x));
  // what a less skilled player sees of the fight: the boss, its shockwaves, pillar marks, falling
  // rocks, shots and embers as they were a reaction time ago, and it stands where it means to only
  // to within its aim (a fresh wobble each time it has attention for it). The expert sees it all
  // as it is (no draws: the expert's play is unchanged)
  const PL = player(b), human = PL.react > 0;
  const now = (q) => q.filter((o) => !o.dead).map((o) => ({ ...o }));
  // a moving thing is followed by eye: where it was seen, carried on at the speed it was seen going
  const ahead = (q) => q.map((o) => ({ ...o, x: o.x + (o.vx || 0) * PL.react, y: o.y + (o.vy || 0) * PL.react }));
  const Bv = human ? delayed(b, 'boss', { state: B.state, tx: B.tx, x: B.x, hw: B.hw, y: B.y, locked: B.locked, dazed: bossDazed(B) }) : { state: B.state, tx: B.tx, x: B.x, hw: B.hw, y: B.y, locked: B.locked, dazed: bossDazed(B) };
  const seenWaves = human ? ahead(delayed(b, 'waves', now(sim.waves))) : sim.waves, seenPillars = human ? delayed(b, 'pillars', now(sim.pillars)) : sim.pillars;
  const seenRocks = human ? delayed(b, 'rocks', now(sim.rocks)) : sim.rocks, seenShots = human ? ahead(delayed(b, 'shots', now(sim.shots))) : sim.shots;
  const seenEmbers = human ? ahead(delayed(b, 'embers', now(sim.embers))) : sim.embers;
  if (human && ready(b, 'bossAim')) M.off = aimNoise(b, 24);
  // a pound is seen coming: the wind-up (or the Lord coming down) gives away when the floor is hit,
  // so the player knows when the shockwaves leave the boss and where they are, before seeing them
  if (human) {
    const len = Bv.state === 'windup' ? (B.kind === 'golem' ? G_WINDUP[B.angry ? 1 : 0] : L_WINDUP[(B.phase || 1) - 1]) : Bv.state === 'fall' ? Math.max(0, B.floorY - Bv.y) / L_FALL_V : null;
    if (len != null && M.cue !== Bv.state) { M.cue = Bv.state; M.slam = notices(b) ? { at: sim.t - PL.react + len + gauss(b) * PL.aim * 0.2, x: Bv.x } : null; }
    if (len == null) M.cue = null;
    const sl = M.slam, dt = sl ? sim.t - sl.at : -1;
    if (sl && dt >= 0 && dt < WAVE_LIFE) for (const d of [-1, 1]) seenWaves.push({ x: sl.x + d * (B.hw + 6 + WAVE_V * dt), vx: d * WAVE_V, dead: false });
  }
  const keys = [];
  let target = p.x, jump = false, slash = false, faceTo = Math.sign(B.x - p.x) || p.face;

  // in the air off the raft (the lava threw him up): steer back over the floor
  if (!p.ground && (p.x < lo || p.x > hi)) { s.hold([p.x < lo ? 'right' : 'left']); return true; }

  if (B.kind === 'golem' || B.kind === 'lord') {
    if (Bv.dazed) target = Bv.x - faceTo * (Bv.hw + hw + 26);
    else if (B.kind === 'lord' && (Bv.state === 'hunt' || Bv.state === 'fall' || Bv.state === 'air' || Bv.state === 'crouch')) {
      // a leap: wait while the shadow hunts, run out from under it once it stops
      const danger = (Bv.state === 'fall' || Bv.locked) && Math.abs(p.x - Bv.tx) < Bv.hw + hw + 46;
      if (danger) {
        let away = Math.sign(p.x - Bv.tx) || (p.x < (lo + hi) / 2 ? 1 : -1);
        if ((away < 0 && p.x - lo < 70) || (away > 0 && hi - p.x < 70)) away = -away;
        target = clampX(Bv.tx + away * (Bv.hw + hw + 90));
      } else target = p.x;
      faceTo = Math.sign(Bv.tx - p.x) || faceTo;
    }
    else {
      const side = Math.sign(p.x - Bv.x) || 1;
      let t = Bv.x + side * 165;
      if (t < lo || t > hi) t = Bv.x - side * 165;
      if (t < lo || t > hi) t = clampX(Bv.x + side * 165);
      // don't run through the golem to get there: only switch sides over its head
      target = Math.sign(t - Bv.x) === side ? t : clampX(Bv.x + side * 165);
    }
    for (const w of seenWaves) {
      if (w.dead) continue;
      const d = p.x - w.x;
      if (Math.sign(d) === Math.sign(w.vx) && Math.abs(d) < 46 + hw && p.ground) jump = true;
    }
  } else {
    const mid = (B.x0 + B.x1) / 2;
    if (Bv.dazed) target = Bv.x - faceTo * (Bv.hw + hw + 24);
    else if (Bv.state === 'rear' || Bv.state === 'dive') {
      let away = Math.sign(p.x - Bv.x) || (p.x < mid ? 1 : -1);
      if ((away < 0 && p.x - lo < 90) || (away > 0 && hi - p.x < 90)) away = -away;
      target = clampX(p.x + away * 200);
      M.away = away;
    } else target = clampX(mid + (p.x < mid ? -40 : 40));
  }
  // fire pillars: stand in a gap between the marks
  const live = seenPillars.filter((q) => !q.dead);
  if (live.length) {
    const unsafe = (x) => live.some((q) => Math.abs(x - q.x) < PILLAR_HW + hw + 5);
    if (unsafe(target) || unsafe(p.x)) {
      let best = null;
      for (let x = lo; x <= hi; x += 4) if (!unsafe(x) && (best == null || Math.abs(x - p.x) < Math.abs(best - p.x))) best = x;
      if (best != null) target = best;
    }
  }
  // rocks shaken loose: step out from under their shadows
  for (const q of seenRocks) if (!q.dead && Math.abs(q.x - p.x) < hw + 16 && Math.abs(q.land - p.y) < 30) target = clampX(p.x + (p.x < q.x ? -70 : 70));

  // threats the blade can meet: fireballs, boulders, embers
  for (const q of seenShots) {
    if (q.dead) continue;
    const dx = q.x - p.x, dy = q.y - (p.y - h / 2), r = q.r || 7;
    if (Math.abs(dx) < hw + 46 + r && Math.abs(dy) < h + 20 && (Math.sign(dx) === p.face || Math.abs(dx) < 10)) slash = true;
  }
  for (const e of seenEmbers) {
    if (e.dead || e.state === 'warn') continue;
    const dx = e.x - p.x, dy = e.y - p.y;
    if (Math.abs(dy) < h + 10 && Math.abs(dx) < hw + 44) { if (Math.sign(dx) === p.face) slash = true; else faceTo = Math.sign(dx); }
  }
  if (Bv.dazed && Math.abs(Bv.x - p.x) < Bv.hw + hw + 50 && p.face === Math.sign(Bv.x - p.x) && Math.abs(p.y - Bv.y) < 60) slash = true;

  // move: toward the target, then turn to face the boss
  const dx = (human ? clampX(target + (M.off || 0)) : target) - p.x;
  if (Math.abs(dx) > 8) keys.push(dx < 0 ? 'left' : 'right');
  else if (p.ground && p.face !== faceTo && Math.abs(p.vx) < 30) keys.push(faceTo < 0 ? 'left' : 'right');
  if (jump || (M.jumpT > 0 && !p.ground)) { keys.push('up'); M.jumpT = jump ? 0.3 : M.jumpT - 1 / 120; }
  else M.jumpT = 0;
  if (slash && (b.rand ? b.rand() > slow * 0.6 : true)) g.press.slash = true;
  s.hold(keys);
  mem.bot = null;                      // after the fight the climb starts fresh
  return true;
}
