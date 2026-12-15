// ─────────────────────────────────────────────────────────────
//  EMERALD TEMPLE — the bot (bench.mjs and test.mjs). It plays through the controls only (s.hold), with the
//  route planner (plan.js) as its sense of direction: from where it stands it heads for the next glyph plate
//  in the order over the door, then the door (and, when it is melting low, a spring or a dew lily on the way).
//  Before each move it plays the move forward on a copy of the level (sim.clone()) and waits while that
//  move would run it into a raised spike or a dart. Skill comes from the shared player model
//  (tools/lib/player.mjs): it decides only once an attention span, now and then doesn't look ahead for the
//  traps (notices), sets off a reaction time after it saw the way was clear (so its timing can be off), and
//  now and then steps on the wrong glyph plate (a slip). The expert has none of these limits.
//  Section 3: a player who doesn't spot the hairline cracks (notices, once a life) takes false floors for
//  real floor until one gives way under him; a stone guardian walking at him gets the blade; on a crumbling
//  step it never stands about waiting, and it doesn't jump for a step that has fallen and not grown back.
// ─────────────────────────────────────────────────────────────
import { TILE, DT, MAX_HP, STAGES, sizeIdx, tileAt, ROCK, playerBox, stateMap, FREEZE_COST, canFreeze, GUARD_HW, CRUMBLE_T } from './world.js';
import { bestMove, movesToward, macroInput, nodeOf, graphFor, distTo, routeTo, atGoal } from './plan.js';
import { player, ready, slips, notices } from '../../tools/lib/player.mjs';

const keysOf = (inp) => [...(inp.dir < 0 ? ['left'] : inp.dir > 0 ? ['right'] : []), ...(inp.jumpHeld ? ['up'] : [])];

let wary = true;                    // (a bot that has seen the cracks counts landing on a false floor as a trap)
/** Would this move, started now, run him into a trap? (played forward on a copy) */
//  want: the spot the move is meant to end on; a false floor giving way and dropping him somewhere else counts too.
export function risky(sim, mac, rest = 0.3, want = null) {
  const c = sim.clone(), hp = c.hits;
  let airborne = false;
  const fell = () => wary && want != null && c.ff.some((f, j) => f.gone && !sim.ff[j].gone);
  for (let i = 0; i < 420; i++) {
    const inp = macroInput(mac, i, c.p, airborne);
    c.step({ ...inp, jumpPress: inp.jumpPress });
    if (c.hits > hp || c.p.dead) return true;
    if (!c.p.ground) airborne = true;
    const moved = mac.kind === 'walk' ? i * DT >= mac.t || airborne : airborne;
    if (moved && c.p.ground && Math.abs(c.p.vx) < 1) {
      for (let j = 0; j < Math.max(rest, 0.25) / DT; j++) {                    // and a moment's rest after it
        c.step({ dir: 0, jumpPress: false, jumpHeld: false });
        if (c.hits > hp) return true;
      }
      if (fell()) { const sm = stateMap(sim.base, sim.lever, sim.held); for (let j = 0; j < 240 && !c.p.ground; j++) c.step({ dir: 0 }); return nodeOf(sm, c.p) !== want; }
      break;
    }
  }
  return false;
}
/** Where a move, started now, leaves him standing (played forward on a copy): a node id, or null. */
function landing(sim, m, mac) {
  const c = sim.clone();
  let airborne = false;
  for (let i = 0; i < 420; i++) {
    c.step(macroInput(mac, i, c.p, airborne));
    if (!c.p.ground) airborne = true;
    const moved = mac.kind === 'walk' ? i * DT >= mac.t || airborne : airborne;
    if (moved && c.p.ground && Math.abs(c.p.vx) < 1) return nodeOf(m, c.p);
  }
  return null;
}
/** Hops over a stone guardian, towards d: the jump that lands him past it, unhurt (played forward), or null. */
const HOPS = [-1, 1].map((d) => [0, 0.12].flatMap((pre) => [0.26, 0.16, 0.6].map((hold) => ({ kind: 'jump', pre, d1: d, hold, ts: 99, d2: d }))));
function hopOver(sim, d) {
  const p = sim.p, gq = sim.guards.filter((q) => Math.abs(q.y - p.y) < 2 && Math.sign(q.x - p.x) === d && Math.abs(q.x - p.x) < 6 * TILE)
    .sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  if (!gq) return null;
  for (const mac of HOPS[d > 0 ? 1 : 0]) {
    const c = sim.clone(), hp = c.hits;
    let airborne = false, ok = false;
    for (let i = 0; i < 300; i++) {
      c.step(macroInput(mac, i, c.p, airborne));
      if (c.hits > hp || c.p.dead) break;
      if (!c.p.ground) airborne = true;
      if (airborne && c.p.ground) {
        const g2 = c.guards[sim.guards.indexOf(gq)];
        ok = Math.abs(c.p.y - p.y) < 2 && (c.p.x - g2.x) * d > GUARD_HW + 8;
        for (let j = 0; ok && j < 0.3 / DT; j++) { c.step({ dir: 0 }); if (c.hits > hp) ok = false; }
        break;
      }
    }
    if (ok) return mac;
  }
  return 'wait';
}
/** Hops and steps to get out of the way of a dart or a spike about to rise (tried in this order). */
const DODGES = [
  { kind: 'jump', pre: 0, d1: 0, hold: 0.26, ts: 99, d2: 0 },
  { kind: 'jump', pre: 0, d1: 0, hold: 0.6, ts: 99, d2: 0 },
  { kind: 'jump', pre: 0, d1: 1, hold: 0.26, ts: 99, d2: 1 },
  { kind: 'jump', pre: 0, d1: -1, hold: 0.26, ts: 99, d2: -1 },
  { kind: 'walk', d1: 1, t: 0.25 }, { kind: 'walk', d1: -1, t: 0.25 },
  { kind: 'walk', d1: 1, t: 0.45 }, { kind: 'walk', d1: -1, t: 0.45 },
];
/** Would standing still for a moment get him hurt? */
function standingRisky(sim, secs = 0.35) {
  const c = sim.clone(), hp = c.hits;
  for (let i = 0; i < secs / DT; i++) { c.step({ dir: 0, jumpPress: false, jumpHeld: false }); if (c.hits > hp) return true; }
  return false;
}

/** Floor all the way from where he stands to x, and nothing in the way of his body? */
function flatTo(m, p, x) {
  const r = Math.round(p.y / TILE), c0 = Math.floor(p.x / TILE), c1 = Math.floor(x / TILE), d = Math.sign(c1 - c0);
  for (let c = c0; c !== c1 + d; c += d) if (tileAt(m, c, r) !== ROCK && tileAt(m, c, r) !== 2 || tileAt(m, c, r - 1) === ROCK || tileAt(m, c, r - 2) === ROCK) return false;
  return true;
}

/** The nearest spring or dew lily still there (within cost `within`), or null. */
function coolest(sim, m, k, id, within) {
  let best = null, bd = within;
  for (const q of graphFor(m, k).goals) {
    if (!q.tag.startsWith('spring') && !q.tag.startsWith('lily')) continue;
    if (q.tag.startsWith('lily') && sim.lilies[+q.tag.slice(4)]?.got) continue;
    if (q.tag.startsWith('spring') && sim.waterAt(+q.tag.slice(6)) < 8) continue;     // (spent)
    const d = distTo(m, k, q.tag).get(id);
    if (d < bd) { bd = d; best = q.tag; }
  }
  return best;
}

/** What to head for now: a tag the planner knows. */
function goalFor(sim, b, m) {
  const p = sim.p, k = p.k, id = nodeOf(m, p), mem = b.mem;
  if (p.cool && (mem.cooling || p.hp < 45) && p.hp < MAX_HP - 2) { mem.cooling = true; return 'stay'; }   // in a spring: freeze right back up
  mem.cooling = false;
  // melting low: a spring or a dew lily, if one is close
  if (p.hp < 45) {
    const best = coolest(sim, m, k, id, 6);
    if (best && !(best.startsWith('spring') && p.cool)) return best;
    if (p.cool && p.hp < MAX_HP - 5) return 'stay';
  }
  if (sim.doorOpen) return 'door';
  const next = m.order[sim.pressed.length];
  if (mem.wrongPlate && !sim.pressed.includes(mem.wrongPlate)) return `plate${mem.wrongPlate}`;
  return `plate${next}`;
}

/** One step of the bot: hold the controls for this frame. */
export function botStep(s, b, mem = b.mem) {
  const g = s.game, sim = g.sim, p = sim.p, P = player(b);
  if (p.dead || sim.done) { s.hold([]); return; }
  if (mem.lives !== sim.resets) {
    mem.lives = sim.resets; mem.run = null; mem.wait = 0; mem.wrongPlate = null; mem.goT = null;
    mem.fooled = sim.base.falses.length > 0 && P.notice < 1 && !notices(b);       // doesn't see the cracks this time
  }
  if (mem.fooled && sim.ff.some((f) => f.gone)) mem.fooled = false;               // fell through one: now it knows
  const m = stateMap(sim.base, sim.lever, sim.held, mem.fooled), run = mem.run;
  wary = !mem.fooled;
  if (run) {                                                       // in the middle of a move: play it out
    const inp = macroInput(run.mac, run.i, p, run.air);
    s.hold(keysOf(inp));
    run.i++;
    if (!p.ground) run.air = true;
    const moved = run.mac.kind === 'walk' ? run.i * DT >= run.mac.t || run.air : run.air;
    if ((moved && p.ground && Math.abs(p.vx) < 1) || run.i > 480 || (p.kbT > 0)) { mem.run = null; return; }
    // walking into a dart it can see coming: hop it (once it notices, a reaction time late)
    if (run.mac.kind === 'walk' && p.ground && sim.flying.length + sim.stones.length + sim.guards.length && ready(b, 'dodge') && (P.notice >= 1 || notices(b))) {
      const c = sim.clone(), h = c.hits;
      for (let i = 0; i < (0.3 + P.react) / DT && c.hits === h; i++) c.step({ dir: run.mac.d1, jumpPress: false, jumpHeld: false });
      if (c.hits > h) { const hop = DODGES.find((d) => !risky(sim, d, 0.05)); if (hop) mem.run = { mac: hop, i: 0, air: false }; }
    }
    return;
  }
  s.hold([]);
  if (!p.ground || Math.abs(p.vx) > 1) return;
  // a stone guardian walking at him, close: hop over it, or else face it and give it the blade (it turns away)
  const gq = sim.guards.find((q) => Math.abs(q.y - p.y) < 2 && Math.abs(q.x - p.x) < 50 && q.stun <= 0 && Math.sign(p.x - q.x) === q.dir);
  if (gq && p.inv <= 0 && (mem.facing || ready(b, 'guard') && (P.notice >= 1 || notices(b)))) {
    mem.goT = null;
    const d = Math.sign(gq.x - p.x) || 1, hop = hopOver(sim, d);
    if (hop && hop !== 'wait') { mem.facing = false; mem.run = { mac: hop, i: 0, air: false }; botStep(s, b, mem); return; }
    if (Math.abs(gq.x - p.x) < 44) {
      mem.facing = true;
      if (d !== p.face) { s.hold([d < 0 ? 'left' : 'right']); return; }
      if (!p.atk && p.atkCD <= 0) g.press.slash = true;
      return;
    }
  }
  mem.facing = false;
  const onCrumb = crumbUnder(sim, p);
  if (mem.goT != null) {                                          // set off a reaction time after it decided
    if (b.t < mem.goT) return;
    mem.goT = null;
    if ((player(b).notice >= 1 || notices(b)) && risky(sim, mem.goMac)) return;  // a last look as it sets off
    mem.run = { mac: mem.goMac, i: 0, air: false };
    botStep(s, b, mem);
    return;
  }
  if (!ready(b, 'move')) return;
  // a slip: step on a glyph plate out of turn (once a level, if there is another plate to step on)
  if (!mem.slipLooked && m.order.length > 1 && !sim.pressed.length) {
    mem.slipLooked = true;
    if (slips(b) || slips(b)) mem.wrongPlate = m.order[1 + Math.floor(b.rand() * (m.order.length - 1))];
  }
  if (mem.wrongPlate && (sim.pressed.includes(mem.wrongPlate) || sim.wrongT > 0)) mem.wrongPlate = null;
  // standing in a dart's line (or on a spike about to rise): hop or step out of the way first
  if (sim.flying.length + sim.stones.length + sim.guards.length + m.spikes.length && (P.notice >= 1 || notices(b)) && standingRisky(sim, 0.45 + P.react)) {
    const dodge = DODGES.find((d) => !risky(sim, d, 0.05));
    if (dodge && standingRisky(sim, 0.25 + P.react)) { mem.run = { mac: dodge, i: 0, air: false }; botStep(s, b, mem); return; }
  }
  const want = goalFor(sim, b, m);
  if (want === 'stay') return;
  // the gates: the lever or an ice statue on the statue plate may be what opens the way
  const id = nodeOf(m, p);
  let tag = routeTo(sim.base, sim.level, p.k, id, sim.lever, sim.held, want)?.tag ?? want;
  if (tag.startsWith('hold') && p.hp < FREEZE_COST + 16) {                       // too melted to freeze: cool off first
    const cool = coolest(sim, m, p.k, id, 99);
    if (cool) tag = cool;
  }
  if ((tag.startsWith('lever') || tag.startsWith('hold')) && atGoal(m, p.k, id, tag)) {
    if (tag.startsWith('lever')) {
      const q = m.levers[+tag.slice(5)], dx = q.x - p.x;
      if (Math.abs(dx) > 8 && Math.sign(dx) !== p.face) { s.hold([dx < 0 ? 'left' : 'right']); return; }   // turn to face it
      if (!p.atk && p.atkCD <= 0 && sim.leverCD <= 0) g.press.slash = true;
      return;
    }
    if (!sim.held && canFreeze(sim.level)) { g.press.freeze = true; return; }
  }
  let mv = bestMove(m, p.k, id, tag);
  // the door, a plate, a lever or the statue plate along the floor he stands on: just walk to it
  const spot = tag === 'door' ? m.exit : tag.startsWith('plate') ? m.plates.find((q) => q.id === +tag.slice(5))
    : tag.startsWith('lever') ? m.levers[+tag.slice(5)] : tag.startsWith('hold') ? m.holds[+tag.slice(4)] : null;
  if (spot && Math.abs(spot.y - p.y) < 2 && Math.abs(spot.x - p.x) > 6 && Math.abs(spot.x - p.x) < 5 * TILE && flatTo(m, p, spot.x))
    mv = { mac: { kind: 'walk', d1: Math.sign(spot.x - p.x), t: Math.min(0.45, Math.abs(spot.x - p.x) / 260) } };
  if (!mv) { mem.run = { mac: { kind: 'walk', d1: b.rand() < 0.5 ? -1 : 1, t: 0.1 }, i: 0, air: false }; return; }
  // a crumbling step it means to land on has fallen: wait for it to grow back (not while on one itself)
  if (!onCrumb && mv.to != null && fallenStep(sim, mv.to % m.C, Math.floor(mv.to / m.C))) return;
  // look before leaping (the expert always; a less skilled player only when it notices)
  let mac = mv.mac;
  // a jump that needs him on the middle of his spot (a narrow gap overhead): shuffle there first
  if (mac.kind === 'jump' && mv.to != null && (!onCrumb || onCrumb < CRUMBLE_T - 0.35)) {
    const cx = (id % m.C) * TILE + TILE / 2;
    if (Math.abs(p.x - cx) > 3 && landing(sim, m, mac) !== mv.to) { mem.run = { mac: { kind: 'walk', d1: Math.sign(cx - p.x), t: Math.abs(p.x - cx) > 8 ? 0.05 : 0.02 }, i: 0, air: false }; botStep(s, b, mem); return; }
  }
  if (!onCrumb && (P.notice >= 1 || notices(b)) && risky(sim, mac, 0.3, mv.to)) {
    // a stone guardian on this floor between him and where he's going: hop over it (or wait for the moment)
    const to = mv.to != null ? (mv.to % m.C) * TILE + TILE / 2 : spot?.x;
    const hop = sim.guards.length && to != null ? hopOver(sim, Math.sign(to - p.x) || 1) : null;
    if (hop === 'wait' && !standingRisky(sim, 0.4)) { mem.wait = (mem.wait || 0) + 1; return; }
    if (hop && hop !== 'wait') { mac = hop; mem.run = { mac, i: 0, air: false }; botStep(s, b, mem); return; }
    const alt = movesToward(m, p.k, nodeOf(m, p), tag).slice(0, 6).find((e) => e.mac !== mac && !risky(sim, e.mac, 0.3, e.to));
    if (alt) mac = alt.mac;                                                         // another way round, clear right now
    else if (!standingRisky(sim, 0.6) && b.t - (mem.waitT ?? b.t) < 6) { mem.waitT ??= b.t; return; }  // wait here for the way to clear (a while)
    else {
      const dodge = DODGES.find((d) => !risky(sim, d, 0.05));                      // something is coming: get out of its way
      if (!dodge && !standingRisky(sim, 0.2)) { mem.wait = (mem.wait || 0) + 1; return; }   // not yet: wait for the moment
      mac = dodge || mv.mac;
    }
  }
  mem.wait = 0; mem.waitT = null;
  if (P.react > 0) { mem.goT = b.t + P.react * (0.3 + 0.7 * b.rand()); mem.goMac = mac; return; }
  mem.run = { mac, i: 0, air: false };
  botStep(s, b, mem);
}

/** Is he standing on a crumbling step that has started to go? (how long it has been going, or 0) */
function crumbUnder(sim, p) {
  const m = sim.m, r = Math.round(p.y / TILE), c = Math.floor(p.x / TILE);
  let t = 0;
  m.crumbs.forEach((q, i) => { if (q.r === r && Math.abs(q.c - c) <= 1 && sim.cr[i].t > 0 && !sim.cr[i].gone) t = Math.max(t, sim.cr[i].t); });
  return t;                                                                    // (how long it has been going: 0 if not)
}
/** Has the crumbling step at (c, r) fallen (and not grown back yet)? */
function fallenStep(sim, c, r) {
  return sim.m.crumbs.some((q, i) => q.r === r && q.c === c && sim.cr[i].gone);
}

/** The rules that must always hold (bench invariants): null if all is well. */
export function rulesBroken(s) {
  const sim = s.game.sim, p = sim.p, m = sim.m;
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return 'the Iceman is not a number';
  if (p.hp < 0 || p.hp > MAX_HP + 1e-9) return `hp ${p.hp}`;
  if (p.x < 0 || p.x > m.w || p.y > m.h + 1) return 'the Iceman left the temple';
  const [x0, y0, x1, y1] = playerBox(p);
  for (let r = Math.floor((y0 + 1) / TILE); r <= Math.floor((y1 - 1) / TILE); r++)
    for (let c = Math.floor((x0 + 1) / TILE); c <= Math.floor((x1 - 1) / TILE); c++) if (tileAt(m, c, r) === ROCK) return `inside the stone at ${c},${r}`;
  for (let i = 0; i < sim.pressed.length; i++) if (sim.pressed[i] !== m.order[i]) return `plate ${sim.pressed[i]} pressed out of turn`;
  if (!STAGES.some((q) => q.k === p.k)) return `size ${p.k}`;
  return null;
}
export { sizeIdx };
