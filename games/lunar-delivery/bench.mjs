// Benchmark contract for Lunar Delivery 3D (see tools/bench.mjs).
// The bot is a careful pilot flying with the same controls as a phone player: the stick (tilt and
// turn) and the THRUST button. It lifts off, hovers over the crate until the hook bites, climbs
// clear of the base buildings and the ridges ahead, cruises to the next pad, steers round erupting
// geysers and falling meteors, picks up fuel canisters that lie on its way, and lowers the crate
// onto the pad. It tops the tank up on the pad between deliveries. Skill comes from the shared
// player model (tools/lib/player.mjs): it flies on what it saw a reaction time ago (the hopper's and
// the crate's place and speed); with a wider aim spread it flies faster, brakes later, steers less
// exactly, refuels later and sets the crate down harder; it judges by eye how much room the crate
// needs over rock and above a blast, how fast it comes down onto a pad and how much fuel a leg
// takes, each off by its aim spread over that margin; it takes a meteor's warning in a reaction
// time after it appears (two attention spans more if it doesn't notice it at once). The expert
// sees and judges everything exactly.
// From level 14 the heavy-crate legs take it several tries: dipping for a fuel canister puts the
// crate where a meteor can reach it, and two hits smash it.
// The mistake: climb, cut the engine and drop out of the sky.
import { PHYS, PAD_R, HALF, legFuel } from './world.js';
import { player, notices, aimNoise, delayed } from '../../tools/lib/player.mjs';

const HOOK = 1.1, CRATE_H = 0.92;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/** Highest ground on the line from (x, z) to `ahead` metres along (dx, dz), and around the hopper. */
function ridge(g, x, z, dx, dz, ahead) {
  let top = -1e9;
  for (let d = -8; d <= ahead; d += 5) top = Math.max(top, g.W.ground(x + dx * d, z + dz * d));
  return top;
}

/** Highest ground within R metres of (x, z). */
function groundAround(g, x, z, R) {
  let top = g.W.ground(x, z);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4, cx = Math.cos(a), sz = Math.sin(a);
    top = Math.max(top, g.W.ground(x + cx * R, z + sz * R), g.W.ground(x + cx * R * 0.5, z + sz * R * 0.5));
  }
  return top;
}

/** Steer round anything standing on the way to (tx, tz): returns the point to aim at instead. */
function roundHazards(g, tx, tz, hooked, mem = null) {
  const p = g.p, dx = tx - p[0], dz = tz - p[2], dist = Math.hypot(dx, dz) || 1e-6, ux = dx / dist, uz = dz / dist;
  const rings = [];
  for (const gy of g.W.geysers) if (p[1] - gy.y < 56) rings.push({ x: gy.x, z: gy.z, r: 12, o: gy });
  for (const d of g.W.domes) if (p[1] - (hooked ? 9 : 0) < d.y + d.r + 3) rings.push({ x: d.x, z: d.z, r: d.r + 5.5, o: d });
  for (const m of g.W.masts) if (p[1] - PHYS.FEET < m.y + m.h + 2.5) rings.push({ x: m.x, z: m.z, r: 5.5, o: m });
  let best = null, bd = 1e9;
  for (const c of rings) {
    const cx = c.x - p[0], cz = c.z - p[2], along = cx * ux + cz * uz, side = cx * uz - cz * ux;
    if (along < -c.r || along > Math.min(dist, 60) || Math.abs(side) > c.r) continue;
    if (along < 0 && Math.hypot(cx, cz) > c.r) continue;                // behind us and we are outside it: flying away
    if (Math.hypot(tx - c.x, tz - c.z) < c.r) continue;              // the goal itself is inside: nothing to gain
    if (along < bd) { bd = along; best = { c, side }; }
  }
  if (!best) return [tx, tz];
  // pass on the side we are already leaning to (side > 0: the hazard lies to the right of the course),
  // and keep to that side until it is passed: flipping sides at the ring's edge hovered on the spot
  let k = best.side > 0 ? 1 : -1;
  if (mem) { mem.sides ??= new Map(); if (mem.sides.has(best.c.o)) k = mem.sides.get(best.c.o); else mem.sides.set(best.c.o, k); }
  const R = best.c.r + 3;                                               // the left-hand vector of the course is (-uz, ux)
  const side = (k) => [best.c.x - uz * k * R, best.c.z + ux * k * R];
  const blocker = (q) => rings.find((c) => c !== best.c && Math.hypot(q[0] - c.x, q[1] - c.z) < c.r);
  let q = side(k), o = blocker(q);
  if (o) {
    // that side runs into the next hazard: the other side, or (hemmed in on both) the middle of the gap
    const q2 = side(-k);
    if (!blocker(q2)) { q = q2; if (mem) mem.sides.set(best.c.o, -k); }
    else q = [(best.c.x + o.x) / 2, (best.c.z + o.z) / 2];
  }
  return q;
}

/** Fly towards (tx, tz) and hold altitude `alt`. vmax = top horizontal speed. */
function fly(g, s, { tx, tz, alt, vmax, climb = 5, sink = 3, push = 0, through = false, dip = false }, noise = 0, b = null) {
  const p = g.p, v = g.v;
  const ex = tx - p[0], ez = tz - p[2];
  const dist = Math.hypot(ex, ez) || 1e-6, ux = ex / dist, uz = ez / dist;
  const sp = through ? vmax : Math.min(vmax, Math.sqrt(2 * 0.6 * dist), dist * 0.9);
  // speed along the course, and the drift across it (killed first: that is what makes it hit the mark)
  const along = v[0] * ux + v[2] * uz, sx = v[0] - along * ux, sz = v[2] - along * uz;
  let cx = ux * (sp - along) * 1.1 - sx * 2.6, cz = uz * (sp - along) * 1.1 - sz * 2.6;
  if (noise && b) { cx += (b.rand() - 0.5) * noise; cz += (b.rand() - 0.5) * noise; }
  // a meteor on its way (2.4 s of warning) that would catch the hopper or the crate: full power away from it
  let dodge = false;
  const cr = g.crate?.hooked ? g.crate.c : null;
  const crLow = cr && cr[1] - 0.92 - g.W.ground(cr[0], cr[2]) < 6;
  const P = b ? player(b) : null, seen = b ? (b.mem.metSeen ??= new WeakMap()) : null;
  for (const m of g.meteors) {
    if (m.done) continue;
    // a meteor's warning is taken in a reaction time after it appears (later if not noticed at once)
    if (seen) {
      if (!seen.has(m)) seen.set(m, b.t + P.react + (P.skill >= 1 || notices(b) ? 0 : 2 * P.every));
      if (b.t < seen.get(m)) continue;
    }
    // during a canister dip the low-hanging crate is in every blast's reach: start fleeing
    // that much sooner there — but only there, or the extra shying slows the whole leg
    const left = Math.max(0, m.warn - m.t), reach = m.r + (crLow && dip ? 4.5 : 2.5);
    const hx = p[0] + v[0] * left, hz = p[2] + v[2] * left;
    const dh = Math.hypot(hx - m.to[0], p[1] - m.to[1], hz - m.to[2]);
    const dc = cr ? Math.hypot(cr[0] + v[0] * left - m.to[0], cr[1] - m.to[1], cr[2] + v[2] * left - m.to[2]) : 1e9;
    if (dh > reach && dc > reach) continue;
    const ax = hx - m.to[0], az = hz - m.to[2], l = Math.hypot(ax, az) || 1;
    // with the crate hanging low, flee just under the drag-scrape speed (6 m/s) and let the
    // climb do the rest: dragging the crate clear at full tilt costs 20 damage a second
    const fleeV = crLow ? 5 : 9;
    cx = ax / l * fleeV; cz = az / l * fleeV; dodge = true;
  }
  if (dodge && b) b.rand();        // one draw a dodging frame, as before: the expert flies exactly the same lines
  const want = Math.hypot(cx, cz);
  let tilt = 0, turn = 0;
  if (want > 0.05) {
    let e = wrap(Math.atan2(cx, cz) - g.yaw), back = false;
    if (Math.abs(e) > Math.PI / 2) { e = wrap(e + Math.PI); back = true; }
    turn = clamp(-e * 4, -1, 1);
    tilt = clamp(want / 0.8, 0, 1) * Math.cos(e) * (back ? -1 : 1);
  }
  g.stick = { id: 'bot', dx: turn, dy: -tilt };
  // altitude: hold a climb rate; burn when below it
  const wantVy = clamp((alt - p[1]) * 0.9, -sink, climb);
  // `push`: a pilot in a hurry keeps the engine lit while tilted, trading a little height for speed
  const below = p[1] < g.W.ceiling - 4;                               // never ride a dodge through the ceiling
  const hurry = push > 0 && want > 1.5 && Math.abs(tilt) > 0.8 && p[1] < alt + push && v[1] < 3 && below;
  // a low-hanging crate is what the blast reaches: while dodging, climb it clear as well as fleeing
  const lowCrate = dodge && cr && cr[1] - 0.92 - g.W.ground(cr[0], cr[2]) < 10;
  s.hold(v[1] < wantVy || hurry || (dodge && below && v[1] < 5 && (Math.abs(tilt) > 0.5 || lowCrate)) ? ['action'] : []);
}

export default {
  levels: 20,
  curveSeeds: 16,                           // worlds differ every run: on 8 one hard world made level 17 read 4.4 (10 Dec 2026)
  // from level 14 the heavy legs take several tries (meteors on the crate): the expert's
  // attempts vary life to life, so the hard meteor levels get time for a few more of them
  limit: (level) => 600 + level * 60 + (level >= 14 ? (level - 13) * 90 : 0),
  stuck: 200,                               // a long leg with a refuel stop is well under this

  progress: (g) => (g.bonus ? 0 : g.leg * 2 + (g.crate?.hooked ? 1 : 0)),

  invariants(g) {
    for (const k of [0, 1, 2]) if (!Number.isFinite(g.p[k]) || !Number.isFinite(g.v[k])) return 'the hopper position or speed is not a number';
    if (Math.abs(g.p[0]) > HALF + 40 || Math.abs(g.p[2]) > HALF + 40) return `the hopper left the map at (${g.p[0].toFixed(0)}, ${g.p[2].toFixed(0)})`;
    if (g.p[1] > g.W.ceiling + 60) return `the hopper is ${(g.p[1] - g.W.ceiling).toFixed(0)} m above the flying ceiling`;
    if (g.p[1] - PHYS.FEET < g.W.ground(g.p[0], g.p[2]) - 0.5) return 'the hopper is under the ground';
    if (!(g.fuel >= 0 && g.fuel <= 100)) return `fuel is ${g.fuel}`;
    if (!g.bonus && g.leg > g.legs) return `delivery ${g.leg} of ${g.legs}`;
    const c = g.crate;
    if (c && (!Number.isFinite(c.c[0]) || !Number.isFinite(c.c[1]) || !Number.isFinite(c.c[2]) || !Number.isFinite(c.dmg))) return 'the crate position or damage is not a number';
    return null;
  },

  // A person flies on what they saw a reaction time ago: the hopper's place and speed and the
  // crate's, as of P.react seconds back (an expert sees them as they are).
  bot(g, s, b) {
    if (player(b).react <= 0) return this.pilot(g, s, b);
    const seen = delayed(b, 'flight', { p: g.p.slice(), v: g.v.slice(), c: g.crate?.c.slice() ?? null, crate: g.crate });
    const view = Object.create(g);
    view.p = seen.p; view.v = seen.v;
    if (g.crate && seen.crate === g.crate) { view.crate = Object.create(g.crate); view.crate.c = seen.c; }
    const r = this.pilot(view, s, b);
    if (Object.prototype.hasOwnProperty.call(view, 'stick')) g.stick = view.stick;
    return r;
  },

  pilot(g, s, b) {
    // sloppiness: the aim spread as a share (0 for an expert, 0.45 at the average skill)
    const sloppy = player(b).aim / 1.2, p = g.p, m = b.mem;
    // even an expert never flies the same line twice: a touch of variation that grows with
    // lost lives breaks the deterministic repeat of an attempt that keeps failing one way
    const noise = Math.max(sloppy * 1.2, Math.min(0.35, s.livesLost * 0.06));
    if (g.bonus) {                                          // stardust storm: chase the nearest star
      let best = null, bd = 1e9;
      for (const d of g.W.dust) { if (d.got) continue; const dd = Math.hypot(d.x - p[0], d.y - p[1], d.z - p[2]); if (dd < bd) { bd = dd; best = d; } }
      if (!best) return s.hold([]);
      return fly(g, s, { tx: best.x, tz: best.z, alt: best.y, vmax: 12 }, noise, b);
    }
    const c = g.crate;
    if (!c) return s.hold([]);
    const padHere = g.W.pads[c.pad], T = g.W.pads[c.pad + 1];
    const here = g.W.ground(p[0], p[2]);

    if (!c.hooked) {
      // top the tank up on the pad first (landed in the middle, away from both crates)
      const onPad = g.landed && g.padUnder();
      if (onPad && g.fuel < 99.5 && !m.goUp) { g.stick = null; return s.hold([]); }
      if (onPad) m.goUp = true;
      if (!g.landed && !m.goUp && g.fuel < 88 - sloppy * 35) {
        const d = Math.hypot(p[0] - padHere.x, p[2] - padHere.z), sp = Math.hypot(g.v[0], g.v[2]);
        const down = d < 2.5 && sp < 1.5;
        // a person comes down a little faster than they mean to, by the aim spread over the slack
        // to a crash (an expert lands exactly)
        if (down && m.landErr == null) m.landErr = player(b).skill < 1 ? Math.abs(aimNoise(b, PHYS.SAFE_VY - 2.2)) : 0;
        if (!down) m.landErr = null;
        return fly(g, s, { tx: padHere.x, tz: padHere.z, alt: down ? padHere.y : padHere.y + 7, vmax: 4, sink: 2.2 + (m.landErr || 0) }, noise, b);
      }
      const hookAlt = c.c[1] + CRATE_H + HOOK + 3.4;
      const [ax, az] = roundHazards(g, c.c[0], c.c[2], false);
      return fly(g, s, { tx: ax, tz: az, alt: hookAlt, vmax: 6 }, noise, b);
    }
    m.goUp = false;
    const hang = PHYS.CABLE + HOOK + CRATE_H;               // hopper centre to the crate's underside
    const heavy = c.kind === 'heavy';
    const dPad = Math.hypot(p[0] - T.x, p[2] - T.z);
    const sp = Math.hypot(g.v[0], g.v[2]);

    // fuel: is the pad in reach, or is a canister on this leg needed? Once chosen, it stays the
    // goal until it is picked up.
    const perM = g.burn * (heavy ? 0.125 : 0.09);         // % of the tank per metre, flown well
                                                          // (measured ~0.107/0.073 at full-stick cruise)
    if (m.canKey !== `${c.pad}`) {
      m.canKey = `${c.pad}`; m.can = null; m.shun = []; m.nearT = null; m.ll = s.livesLost; m.canD = 1e9; m.sides = null;
      // how far off its reading of what the rest of this leg needs is (an expert reads it exactly)
      m.fuelErr = player(b).skill < 1 ? aimNoise(b, 0.2) : 0;
    }
    // a canister it died going for, or hovers beside without ever grabbing (on a knoll the
    // crate can't cross without smashing), is given up on — the list survives the lost life.
    // (A death with the tank dry is the leg's fuel problem, not this canister's fault — but
    // dying dry while CHASING a canister means that plan failed, so the next life sets it
    // aside and tries another, alternating: a deterministic loop never clears a leg.)
    if (s.livesLost !== m.ll) {
      m.ll = s.livesLost;
      if (m.can && m.canD < 30 && m.lastFuel > 5) m.shun.push(m.can);
      else if (m.can && m.lastFuel <= 5) m.avoid1 = m.avoid1 === m.can ? null : m.can;
      m.can = null; m.nearT = null; m.dipFor = null; m.dipDown = false; m.sides = null;
    }
    m.lastFuel = g.fuel;
    if (m.can?.got) { m.can = null; m.nearT = null; }
    if (m.can) {
      const d = Math.hypot(m.can.x - p[0], m.can.z - p[2]);
      m.canD = d;
      if (d < 9) { m.nearT ??= b.t; if (b.t - m.nearT > 10) { m.shun.push(m.can); m.can = null; m.nearT = null; } }
      else m.nearT = null;
    }
    // dip for a canister only when the pad is out of reach on the tank (no meteor lands near a
    // canister still waiting, so a dip is safe; but it costs time and a slow descent)
    // what the rest of the leg costs from here, by the game's own fuel sum (the climb over the
    // highest rock still ahead included): the straight-line price alone ran tanks dry on ridges
    const rest = legFuel(g.W.ground, { x: p[0], z: p[2], y: p[1] + 8 }, T, g.level, c.kind).fuel * (1 + (m.fuelErr || 0));
    const canReach = g.fuel > Math.max(perM * dPad * 1.05 + 4, rest * 1.08);
    if (!m.can && (g.fuel < Math.max(perM * dPad * 1.3 + 16, rest * 1.2) || g.fuel < 45)) {
      // a canister parked in a geyser's blast is a trap: roundHazards never lets the bot reach it
      const inGeyser = (f) => g.W.geysers.some((gy) => Math.hypot(f.x - gy.x, f.z - gy.z) < 14);
      const open = g.W.fuel.filter((f) => !f.got && f.leg === c.pad && !m.shun.includes(f) && f !== m.avoid1 && !inGeyser(f));
      // the shunned ones back, one at a time, when what is left cannot cover the leg:
      // a retried knoll can be survived with luckier meteors, an empty tank cannot
      if (m.shun.length && g.fuel + open.length * PHYS.CAN < perM * dPad * 1.15 + 8) { open.push(m.shun.shift()); }
      const lx = T.x - p[0], lz = T.z - p[2];
      let bd = 1e9;
      // the canisters on the way, nearest first: take the first one the tank has room for when it
      // gets there (a canister into a full tank is fuel thrown away), or the last one on the way
      const onWay = open.filter((f) => {
        const fx = f.x - p[0], fz = f.z - p[2], along = (fx * lx + fz * lz) / (dPad || 1);
        return along > -6 && along < dPad + 6 && Math.hypot(f.x - T.x, f.z - T.z) < dPad + 12;
      }).sort((q, r) => Math.hypot(q.x - p[0], q.z - p[2]) - Math.hypot(r.x - p[0], r.z - p[2]));
      // (when the leg needs every one that is left, it takes them as they come)
      const needCans = Math.max(0, Math.ceil((rest * 1.15 - g.fuel) / (PHYS.CAN * 0.85)));
      for (let i = 0; i < onWay.length && !m.can; i++) {
        const f = onWay[i], arrive = g.fuel - perM * Math.hypot(f.x - p[0], f.z - p[2]) * 1.3;
        if (onWay.length - i <= needCans || arrive <= 100 - 0.7 * PHYS.CAN || i === onWay.length - 1) m.can = f;
        // too far to reach on what is left: the nearest one, then
        if (m.can && arrive < 10) m.can = onWay[0];
      }
      if (m.can) bd = Math.hypot(m.can.x - p[0], m.can.z - p[2]);
      // none on the way and the tank alone will not make the pad: detour to the nearest one anywhere
      if (!m.can && g.fuel < perM * dPad * 1.15 + 8) {
        for (const f of open) {
          const d = Math.hypot(f.x - p[0], f.z - p[2]);
          // only one the tank can reach, and worth the trip there and back
          if (d < bd && perM * d * 1.2 < g.fuel && 2 * d * perM < 0.6 * PHYS.CAN) { bd = d; m.can = f; }
        }
      }
      if (m.can) m.nearT = null;
    }
    const can = m.can;
    let tx = T.x, tz = T.z;
    if (can) {
      // grab from the low side: park the hopper a couple of metres off the canister over the
      // lowest ground around, so the hanging crate is not pressed into a bump — one slam smashes
      if (m.dipFor !== can || m.dipLife !== s.livesLost) {
        m.dipFor = can; m.dipLife = s.livesLost; m.dipDown = false;
        // the hook-up reach is 3.4 m from the hopper: the further off to the side, the lower the
        // hopper (and the hanging crate) has to come, so score each spot by the room left under the
        // crate at the highest the hopper can be there (right over the canister counts too: in a
        // hollow, that is the lowest ground about)
        const spots = [];
        for (const r of [0, 1.2, 2.1]) for (let k = 0; k < (r ? 8 : 1); k++) {
          const a = k * Math.PI / 4, ox = can.x + Math.cos(a) * r, oz = can.z + Math.sin(a) * r;
          const top = can.y + Math.sqrt(3.25 * 3.25 - r * r);
          spots.push({ room: top - hang - groundAround(g, ox, oz, 2.5), top, ox, oz });
        }
        spots.sort((q, r) => r.room - q.room);
        // park over low ground, from a different side after each lost life: the same
        // approach into the same shower keeps ending the same way
        const pick = spots[s.livesLost % 3];
        m.dip = [pick.ox, pick.oz]; m.dipTop = pick.top;
      }
      [tx, tz] = Math.hypot(can.x - p[0], can.z - p[2]) < 25 ? m.dip : [can.x, can.z];
    }
    const goalDist = Math.hypot(tx - p[0], tz - p[2]) || 1;
    [tx, tz] = roundHazards(g, tx, tz, true, m);
    const dx = tx - p[0], dz = tz - p[2], dist = Math.hypot(dx, dz) || 1, ux = dx / dist, uz = dz / dist;

    // cruising height: the crate clear of the ground in the stretch ahead, and (once meteors fall,
    // from level 6) high enough that a strike anywhere near reaches neither crate nor hopper
    const top = ridge(g, p[0], p[2], ux, uz, Math.min(dist, 40 + sp * 5));
    const nearTop = ridge(g, p[0], p[2], ux, uz, Math.min(dist, 12));
    const blast = g.meteorRate ? (g.level >= 14 ? 9 : 7.5) + 1.5 : 0;
    const under = blast ? groundAround(g, p[0] + g.v[0] * 2.5, p[2] + g.v[2] * 2.5, 13) : nearTop;
    // a person judges by eye how much room the crate needs over the rock ahead and above a blast:
    // off by the aim spread over each margin, judged afresh every few seconds (an expert exactly)
    if (player(b).skill < 1 && !(b.t < m.judgeT)) {
      m.judgeT = b.t + 3;
      m.rockErr = aimNoise(b, 3);
      m.blastErr = aimNoise(b, blast);
    }
    let alt = Math.max(top + hang + 3 - sloppy * 1.5 + (m.rockErr || 0), under + hang + blast + (m.blastErr || 0));
    // the crate trails metres behind the hopper on the cable: keep IT clear of the bumps
    // around its own spot too, or a basin's pinpoint ridge swats it mid-cruise
    alt = Math.max(alt, groundAround(g, c.c[0], c.c[2], 6) + hang + 1.5);
    let vmax = (heavy ? 9 : 13) + sloppy * 4, sink = 3, push = goalDist > 60 ? 22 : 8;
    const through = false;
    if (can) {
      // hover down onto the canister: stay high until close, then just low enough to reach it
      // (within 3.4 m of the hopper) with the crate barely off the ground
      vmax = Math.min(vmax, 2 + goalDist * 0.3);
      // stay at cruise height (the crate safely high) until close AND slow: descending while
      // still moving swings the crate like a pendulum and whip-slams it into the next bump.
      // Once the descent starts it is seen through — flapping between dive and cruise burns
      // the tank dry.
      if (!m.dipDown && goalDist < 16) {
        // a sharp pilot times the dive: meteors land where the hopper lingers, so wait out
        // the ones already falling near the canister and go in the gap — briefly, because
        // lingering draws the next shower onto this very spot
        const hot = g.meteorRate && g.meteors.some((mm) => !mm.done && Math.hypot(mm.to[0] - can.x, mm.to[2] - can.z) < 22);
        m.waitT ??= b.t;
        if (!hot || sloppy > 0.15 || g.fuel < 45 || b.t - m.waitT > 12) { m.dipDown = true; m.waitT = null; }
        else vmax = Math.min(vmax, 2.5);
      }
      if (m.dipDown && goalDist > 30) m.dipDown = false;      // blown far off (a dodge): approach again
      if (m.dipDown) {
        vmax = Math.min(vmax, 3);
        const crateGnd = groundAround(g, c.c[0], c.c[2], 3);
        alt = Math.min(m.dipTop ?? can.y + 2.9, Math.max(can.y + 1.2, crateGnd + hang + 0.3));
        alt = Math.max(alt, groundAround(g, p[0], p[2], 3) + PHYS.FEET + 1.6);   // feet off the slope
        sink = 6; push = 0;
      }
    } else if (dPad < 10) vmax = 4;
    // the crate must clear the ground just ahead before the hopper moves off
    if (p[1] < nearTop + hang + 0.8 && !(can && goalDist < 22)) vmax = Math.min(vmax, 1.5);
    // feet close to the ground round about (climbing out of a canister dip, say): straight up first,
    // or the slope rises into the legs
    if (!(can && m.dipDown) && p[1] - PHYS.FEET - groundAround(g, p[0], p[2], 4) < 3) vmax = 0;
    // and while it still skims the ground (climbing out of a canister dip, say), stay under
    // the drag-scrape speed: racing off drags it across the grab-site's bumps
    if (c.c[1] - CRATE_H - groundAround(g, c.c[0], c.c[2], 3) < 1.2) vmax = Math.min(vmax, 4.5);
    // over the pad and steady: lower the crate
    const swing = Math.hypot(c.c[0] - p[0], c.c[2] - p[2]);
    if (!can && dPad < 3.2 + sloppy * 2.5 && sp < 1.6 + sloppy * 2 && swing < 2.2 + sloppy * 2) {
      alt = T.y + hang - 1.5; sink = (c.kind === 'fragile' ? 0.8 : 1.1) + sloppy * 3.2;
      if (c.c[1] - CRATE_H - T.y > 3) sink = Math.max(sink, 2.6);
    } else if (!can && dPad < 9) alt = Math.max(T.y + hang + 2.5, here + hang + 1);   // come down over the pad while lining up
    // never let the crate come down hard: it breaks at about 3 m/s (a fragile one at under 2)
    const crateUp = c.c[1] - CRATE_H - g.W.ground(c.c[0], c.c[2]);
    if (crateUp < 6) sink = Math.min(sink, (c.kind === 'fragile' ? 1.2 : 1.9) + sloppy * 2.5);
    fly(g, s, { tx, tz, alt, vmax, sink, push, through, dip: !!(can && m.dipDown) }, noise, b);
  },

  // climb, then cut the engine and fall
  mistake(g, s, b) {
    const m = b.mem;
    m.lives0 ??= s.livesLost;
    if (s.livesLost > m.lives0) { s.hold([]); g.stick = null; return true; }
    g.stick = null;
    const high = g.p[1] - PHYS.FEET - g.W.ground(g.p[0], g.p[2]);
    if (!m.drop && high < 16) s.hold(['action']); else { m.drop = true; s.hold([]); if (g.landed) m.drop = false; }
    return false;
  },
};
