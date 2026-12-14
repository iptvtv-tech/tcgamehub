// ─────────────────────────────────────────────────────────────
//  EMERALD TEMPLE — the bot (bench.mjs and test.mjs). It plays through the controls only (s.hold), with the
//  route planner (plan.js) as its sense of direction: from where it stands it heads for the next glyph plate
//  in the order over the door, then the door (and, when it is melting low, a spring or a dew lily on the way).
//  Before each move it plays the move forward on a copy of the level (sim.clone()) and waits while that
//  move would run it into a raised spike or a dart. Skill comes from the shared player model
//  (tools/lib/player.mjs): it decides only once an attention span, now and then doesn't look ahead for the
//  traps (notices), sets off a reaction time after it saw the way was clear (so its timing can be off), and
//  now and then steps on the wrong glyph plate (a slip). The expert has none of these limits.
// ─────────────────────────────────────────────────────────────
import { TILE, DT, MAX_HP, STAGES, sizeIdx, tileAt, ROCK, playerBox, stateMap, FREEZE_COST, canFreeze } from './world.js';
import { bestMove, movesToward, macroInput, nodeOf, graphFor, distTo, routeTo, atGoal } from './plan.js';
import { player, ready, slips, notices } from '../../tools/lib/player.mjs';

const keysOf = (inp) => [...(inp.dir < 0 ? ['left'] : inp.dir > 0 ? ['right'] : []), ...(inp.jumpHeld ? ['up'] : [])];

/** Would this move, started now, run him into a trap? (played forward on a copy) */
export function risky(sim, mac, rest = 0.3) {
  const c = sim.clone(), hp = c.hits;
  let airborne = false;
  for (let i = 0; i < 420; i++) {
    const inp = macroInput(mac, i, c.p, airborne);
    c.step({ ...inp, jumpPress: inp.jumpPress });
    if (c.hits > hp || c.p.dead) return true;
    if (!c.p.ground) airborne = true;
    const moved = mac.kind === 'walk' ? i * DT >= mac.t || airborne : airborne;
    if (moved && c.p.ground && Math.abs(c.p.vx) < 1) {
      for (let j = 0; j < rest / DT; j++) { c.step({ dir: 0, jumpPress: false, jumpHeld: false }); if (c.hits > hp) return true; }   // and a moment's rest after it
      break;
    }
  }
  return false;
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
  const g = s.game, sim = g.sim, m = stateMap(sim.base, sim.lever, sim.held), p = sim.p, P = player(b);
  if (p.dead || sim.done) { s.hold([]); return; }
  const run = mem.run;
  if (mem.lives !== sim.resets) { mem.lives = sim.resets; mem.run = null; mem.wait = 0; mem.wrongPlate = null; mem.goT = null; }
  if (run) {                                                       // in the middle of a move: play it out
    const inp = macroInput(run.mac, run.i, p, run.air);
    s.hold(keysOf(inp));
    run.i++;
    if (!p.ground) run.air = true;
    const moved = run.mac.kind === 'walk' ? run.i * DT >= run.mac.t || run.air : run.air;
    if ((moved && p.ground && Math.abs(p.vx) < 1) || run.i > 480 || (p.kbT > 0)) { mem.run = null; return; }
    // walking into a dart it can see coming: hop it (once it notices, a reaction time late)
    if (run.mac.kind === 'walk' && p.ground && sim.flying.length + sim.stones.length && ready(b, 'dodge') && (P.notice >= 1 || notices(b))) {
      const c = sim.clone(), h = c.hits;
      for (let i = 0; i < (0.3 + P.react) / DT && c.hits === h; i++) c.step({ dir: run.mac.d1, jumpPress: false, jumpHeld: false });
      if (c.hits > h) { const hop = DODGES.find((d) => !risky(sim, d, 0.05)); if (hop) mem.run = { mac: hop, i: 0, air: false }; }
    }
    return;
  }
  s.hold([]);
  if (!p.ground || Math.abs(p.vx) > 1) return;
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
  if (sim.flying.length + sim.stones.length + m.spikes.length && (P.notice >= 1 || notices(b)) && standingRisky(sim, 0.45 + P.react)) {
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
  // look before leaping (the expert always; a less skilled player only when it notices)
  let mac = mv.mac;
  if ((P.notice >= 1 || notices(b)) && risky(sim, mac)) {
    const alt = movesToward(m, p.k, nodeOf(m, p), tag).slice(0, 6).find((e) => e.mac !== mac && !risky(sim, e.mac));
    if (alt) mac = alt.mac;                                                         // another way round, clear right now
    else if (!standingRisky(sim, 0.6)) { mem.wait = (mem.wait || 0) + 1; return; }  // wait here for the way to clear
    else {
      const dodge = DODGES.find((d) => !risky(sim, d, 0.05));                      // something is coming: get out of its way
      if (!dodge && !standingRisky(sim, 0.2)) { mem.wait = (mem.wait || 0) + 1; return; }   // not yet: wait for the moment
      mac = dodge || mv.mac;
    }
  }
  mem.wait = 0;
  if (P.react > 0) { mem.goT = b.t + P.react * (0.3 + 0.7 * b.rand()); mem.goMac = mac; return; }
  mem.run = { mac, i: 0, air: false };
  botStep(s, b, mem);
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
