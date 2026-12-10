// Benchmark contract for Vault of Stars (see tools/bench.mjs).
// The vaults are fixed and run on a tick clock, so the bot plans like a careful player: from
// where it stands it searches the game's own rules (vaults.js: lasers, drones, drifting, cracked
// plates, key cards, the hull breach) for the quickest safe route to the airlock, then walks it
// one tick at a time through the arrow keys. Skill comes from the shared player model
// (tools/lib/player.mjs): every key press is off by the timing spread over half a tick (about 1
// move in 16 a tick early or late at the average: a late one is a wait, an early one takes the
// next step now), and now and then it steps the wrong way (a slip); either way it re-plans. If a
// cracked plate has cut it off, it restarts the vault (Space twice), which costs a life, exactly
// as the game tells players to. It plans only around the hazards it has noticed: once an attention
// span it may notice each laser group and drone it hasn't yet (the whole vault is on screen),
// knowing it a reaction time later; it reads each laser's rhythm off by its timing spread over half
// a tick (drawn afresh at each plan), and after a lost life it knows whatever was within two tiles.
// The mistake: step into a live laser or a drone; where a vault has neither in reach, the
// Space-twice restart that throws a life away.
import { step, atGoal, allKeys, initialState, walkable, forcedDir, TICK, COLS, ROWS, DIR_LIST } from './vaults.js';
import { player, ready, aimNoise, slips, notices } from '../../tools/lib/player.mjs';

const ACTIONS = [null, ...DIR_LIST];
const seenTiles = new WeakMap();           // game -> tiles stood on in this level (for progress)

/** Quickest safe list of actions from state `from`, or null. `target(st)` says when we are there. */
function plan(v, from, { budget, since0 = -1, target }) {
  const full = allKeys(v);
  const key = (st, since) => `${st.x},${st.y},${st.t % v.cycle},${st.keys},${st.holes},${st.slide || ''},${since}`;
  let frontier = [{ st: from, since: since0, path: null }];
  const seen = new Set([key(from, since0)]);
  for (let n = 0; n < budget && frontier.length; n++) {
    const next = [];
    for (const node of frontier) {
      for (const a of ACTIONS) {
        const r = step(v, node.st, a);
        if (r.hit) continue;
        let since = node.since >= 0 ? node.since + 1 : -1;
        if (v.breachTicks && since < 0 && v.keyNames.length && r.st.keys === full) since = 0;
        if (v.breachTicks && since >= v.breachTicks) continue;            // the breach would win
        const path = { a, prev: node.path };
        if (target(r.st)) { const out = []; for (let p = path; p; p = p.prev) out.unshift(p.a); return out; }
        const k = key(r.st, v.breachTicks ? since : -1);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push({ st: r.st, since, path });
        if (a === null && r.slid) break;                                  // a drift ignores the keys
      }
    }
    frontier = next;
    if (seen.size > 3e6) return null;
  }
  return null;
}

/** The vault as the player believes it: only the laser groups and drones it knows of, each laser
 *  group's rhythm off by whole ticks (b.mem.phase, drawn at each plan). */
function believe(v, m) {
  const k = m.known, lasers = new Map([...v.laserAt].filter(([, gr]) => k.lasers.get(String(gr)) <= m.now));   // (groups are keyed as strings)
  const laserTiming = {};
  for (const [gr, [on, off, ph]] of Object.entries(v.laserTiming)) laserTiming[gr] = [on, off, ph + (m.phase?.[gr] ?? 0)];
  return { ...v, laserAt: lasers, laserTiming, drones: v.drones.filter((d, i) => k.drones.has(i) && k.drones.get(i) <= m.now) };
}

/** Notice hazards: once an attention span each one not yet noticed may be (a reaction time later it's
 *  known); after a lost life, everything within two tiles of where it happened is known at once. */
function look(g, b) {
  const v = g.v, m = b.mem, P = player(b);
  m.known ??= { lasers: new Map(), drones: new Map() };
  m.now = b.t;
  let changed = false;
  if (m.lives !== m.livesSeen) {
    m.livesSeen = m.lives;
    if (m.diedAt) {
      const [x, y] = m.diedAt, near = (px, py) => Math.abs(px - x) + Math.abs(py - y) <= 2;
      for (const [tile, gr] of v.laserAt) if (near(tile % COLS, Math.floor(tile / COLS)) && !(m.known.lasers.get(String(gr)) <= b.t)) { m.known.lasers.set(String(gr), b.t); changed = true; }
      v.drones.forEach((d, i) => { if (d.cyc.some(([px, py]) => near(px, py)) && !(m.known.drones.get(i) <= b.t)) { m.known.drones.set(i, b.t); changed = true; } });
    }
  }
  if (ready(b, 'hazards')) {
    for (const gr of Object.keys(v.laserTiming)) if (!m.known.lasers.has(gr) && notices(b)) m.known.lasers.set(gr, b.t + P.react);
    v.drones.forEach((d, i) => { if (!m.known.drones.has(i) && notices(b)) m.known.drones.set(i, b.t + P.react); });
  }
  // anything that has just become known: plan again
  const n = [...m.known.lasers.values(), ...m.known.drones.values()].filter((t) => t <= b.t).length;
  if (n !== m.knownN) { m.knownN = n; changed = true; }
  return changed;
}

const goalOf = (v) => (st) => atGoal(v, st) && (!v.keyNames.length || !v.breachTicks || st.keys === allKeys(v));

function restart(g, s, m) {
  // Space, let go, Space again: the game asks twice before it spends a life
  m.rs = (m.rs || 0) + 1;
  s.hold(m.rs % 12 < 6 ? ['action'] : []);
}

export default {
  limit: (level) => 240,
  curveSeeds: 24,                       // the vaults are fixed but the player's slips are not: on 12 runs vault 7 read 2.5-2.8 (10 Dec 2026)
  stuck: 90,

  // key cards first, then new ground covered in this vault
  progress(g) {
    let set = seenTiles.get(g);
    if (!set || set.level !== g.level) { set = new Set(); set.level = g.level; seenTiles.set(g, set); }
    set.add(g.st.y * COLS + g.st.x);
    let keys = 0; for (let k = g.st.keys; k; k >>= 1) keys += k & 1;
    return keys * 1000 + set.size;
  },

  invariants(g) {
    const { x, y, keys } = g.st, v = g.v;
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= COLS || y >= ROWS) return `the astronaut is off the map at (${x}, ${y})`;
    if (!walkable(v, g.st, x, y)) return `the astronaut is standing in a wall, a shut door or a hole at (${x}, ${y})`;
    if (keys < 0 || keys > allKeys(v)) return `key cards ${keys} of ${allKeys(v)}`;
    if (!g.bonus && (g.o2 < 0 || g.o2 > v.o2Ticks)) return `oxygen ${g.o2} of ${v.o2Ticks} ticks`;
    if (g.breachLeft < 0 || g.breachLeft > v.breachTicks) return `breach countdown ${g.breachLeft} of ${v.breachTicks}`;
    return null;
  },

  bot(g, s, b) {
    if (g.done || g.dead) return s.hold([]);
    const v = g.v, st = g.st, m = b.mem;
    m.lives = (m.lives ?? 0) + (g.dead && !m.wasDead ? 1 : 0); if (g.dead && !m.wasDead) m.diedAt = [st.x, st.y]; m.wasDead = g.dead;
    if (look(g, b)) m.plan = null;
    // still on the plan? (same tick, same place, same key cards and plates)
    const i = m.plan ? st.t - m.t0 : -1;
    const at = m.plan && m.states[i];
    if (!at || at.x !== st.x || at.y !== st.y || at.keys !== st.keys || at.holes !== st.holes) {
      const target = g.bonus
        ? (q) => { const c = v.cell[q.y][q.x]; return (c === '*' || c === '$') && !g.collected.has(q.y * COLS + q.x); }
        : goalOf(v);
      const since0 = g.breachLeft > 0 ? v.breachTicks - g.breachLeft : -1;
      // each laser's rhythm as it reads it this time: off by its timing spread over half a tick
      m.phase = {};
      for (const gr of Object.keys(v.laserTiming)) m.phase[gr] = Math.round(aimNoise(b, 0.5));
      const bv = believe(v, m);
      const acts = plan(bv, st, { budget: g.bonus ? 60 : Math.max(0, g.o2 - 1), since0, target });
      if (!acts) {
        m.plan = null;
        if (g.bonus) return s.hold([]);                    // every crystal taken: wait for the clock
        return restart(g, s, m);                           // cut off or out of air: start the vault again
      }
      m.rs = 0;
      const states = [st]; let q = st;
      for (const a of acts) { q = step(bv, q, a).st; states.push(q); }
      m.plan = acts; m.states = states; m.t0 = st.t; m.slipAt = -1;
    }
    let a = m.plan[st.t - m.t0] ?? null;
    // each press is off by the timing spread over half a tick (late: a wait; early: the next step
    // now), and now and then it steps the wrong way (decided once per tick)
    if (m.slipAt !== st.t) {
      m.slipAt = st.t; m.slip = undefined;
      if (!forcedDir(v, st)) {
        const off = Math.round(aimNoise(b, 0.5));
        if (slips(b)) m.slip = ACTIONS[Math.floor(b.rand() * ACTIONS.length)];
        else if (off > 0) m.slip = null;
        else if (off < 0) m.slip = m.plan[st.t - m.t0 + 1] ?? null;
      }
    }
    if (m.slip !== undefined) a = m.slip;
    s.hold(a ? [a] : []);
  },

  mistake(g, s, b) {
    const m = b.mem;
    if (g.dead || (m.lives0 !== undefined && s.livesLost > m.lives0)) { s.hold([]); return true; }
    m.lives0 ??= s.livesLost;
    if (g.done) return false;
    const bad = ACTIONS.find((a) => step(g.v, g.st, a).hit);
    if (bad !== undefined && !forcedDir(g.v, g.st)) { s.hold(bad ? [bad] : []); m.walking = true; return false; }
    if (m.walking) { s.hold([]); return false; }           // the chance passed this tick; look again
    if (b.t > 6) restart(g, s, m);                         // nothing in reach to walk into: waste a life
    return false;
  },
};
