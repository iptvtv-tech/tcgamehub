// ─────────────────────────────────────────────────────────────
//  EMERALD TEMPLE — the route planner (pure). Like Inferno Vault's, it flies the real stepPlayer()
//  (world.js → ../magma-escape/world.js), so what it finds is exactly what a player can do.
//
//  A node is a standing spot: column c on top of floor row r, with room for his body. Moves ("macros")
//  start from rest: a jump (an optional run-up, how long ↑ is held, a change of direction in the air), a
//  walk along the floor, or a drop off an edge with steering. The traps are left out (they are timed: a
//  player waits for them); check.mjs proves the shape of each level, the bots add the timing (bot.js).
//
//  graphFor(m, k) builds the moves for a body size once; distTo(m, k, goal) is every spot's cost to touch a
//  goal (the door, a plate, a bead, a lily, a spring), for the checker's "from anywhere" and the bots' way.
// ─────────────────────────────────────────────────────────────
import { TILE, DT, ROCK, isFloor, tileAt, stepPlayer, bodyH, playerBox, overlap, plateBox, SPRING, stateMap, canFreeze } from './world.js';

export const EXIT = -1;
export const MACROS = (() => {
  const out = [];
  for (const pre of [0, 0.12]) for (const d1 of [-1, 0, 1]) for (const hold of [0.06, 0.16, 0.26, 0.6]) {
    for (const [ts, d2] of [[99, 0], [0.18, -1], [0.18, 0], [0.18, 1], [0.34, -1], [0.34, 0], [0.34, 1]]) {
      if (pre > 0 && d1 === 0) continue;
      if (ts < 99 && d2 === d1) continue;
      out.push({ kind: 'jump', pre, d1, hold, ts, d2 });
    }
  }
  for (const d1 of [-1, 1]) for (const t of [0.05, 0.12, 0.25, 0.45, 0.8]) out.push({ kind: 'walk', d1, t });
  for (const d1 of [-1, 1]) for (const d2 of [-1, 0, 1]) out.push({ kind: 'drop', d1, d2 });
  return out;
})();
const WEIGHT = { jump: 1, walk: 0.25, drop: 0.6 };

/** The input a macro gives on its frame i (airborne: he has left the ground at some point). */
export function macroInput(mac, i, p, airborne) {
  const landed = airborne && p.ground;
  if (mac.kind === 'walk') return { dir: i * DT < mac.t && !airborne ? mac.d1 : 0, jumpPress: false, jumpHeld: false };
  if (mac.kind === 'drop') return { dir: landed ? 0 : airborne && p.air > 0.1 ? mac.d2 : mac.d1, jumpPress: false, jumpHeld: false };
  const i0 = Math.round(mac.pre / DT), held = Math.round(mac.hold / DT), air = (i - i0) * DT;
  return { dir: landed ? 0 : i < i0 ? mac.d1 : air >= mac.ts ? mac.d2 : mac.d1, jumpPress: i === i0, jumpHeld: i >= i0 && i < i0 + held };
}

/** A standing spot: floor at (c, r) with room for a body of size k above it. */
export function standable(m, c, r, k) {
  if (c <= 0 || c >= m.C - 1 || !isFloor(tileAt(m, c, r))) return false;
  const need = Math.ceil(bodyH(k) / TILE);
  for (let i = 1; i <= need; i++) if (tileAt(m, c, r - i) === ROCK) return false;
  return true;
}
export const nodeId = (m, c, r) => r * m.C + c;
export const nodeOf = (m, p) => nodeId(m, Math.floor(p.x / TILE), Math.round(p.y / TILE));
export const restP = (c, r, k) => ({ x: c * TILE + TILE / 2, y: r * TILE, vx: 0, vy: 0, face: 1, ground: true, coyote: 0, buffer: 0, jumpHeld: false, jumped: false, air: 0, kbT: 0, k, atk: null });

/** Everything a route can touch, each with a box (and whether he must be standing in it). */
export function goalsOf(m) {
  const out = [{ tag: 'door', box: [m.exit.x - 21, m.exit.y - 40, m.exit.x + 21, m.exit.y], stand: true }];
  for (const q of m.plates) out.push({ tag: `plate${q.id}`, box: plateBox(q), stand: true });
  m.beads.forEach((q, i) => out.push({ tag: `bead${i}`, box: [q.x - 10, q.y - 10, q.x + 10, q.y + 10] }));
  m.lilies.forEach((q, i) => out.push({ tag: `lily${i}`, box: [q.x - 11, q.y - 11, q.x + 11, q.y + 11] }));
  m.levers.forEach((q, i) => out.push({ tag: `lever${i}`, box: [q.x - 48, q.y - 40, q.x + 48, q.y], stand: true }));
  m.holds.forEach((q, i) => out.push({ tag: `hold${i}`, box: [q.x - 9, q.y - 30, q.x + 9, q.y], stand: true }));
  for (let r = 0; r < m.R; r++) for (let c = 0; c < m.C; c++) if (tileAt(m, c, r) === SPRING && isFloor(tileAt(m, c, r + 1))) out.push({ tag: `spring${r * m.C + c}`, box: [c * TILE + 4, (r + 1) * TILE - 6, (c + 1) * TILE - 4, (r + 1) * TILE], stand: true });
  return out;
}

/** Fly one macro from rest at p0. Returns { node, t, p, hit: Set of goal indexes touched } or null (never settles). */
export function simMacro(m, p0, mac, goals) {
  const p = { ...p0, atk: null, kbT: 0, buffer: 0, coyote: p0.ground ? 0.09 : 0 };
  let airborne = false;
  const hit = new Set();
  for (let i = 0; i < 420; i++) {
    stepPlayer(p, macroInput(mac, i, p, airborne), m);
    if (!p.ground) airborne = true;
    const b = playerBox(p);
    for (let j = 0; j < goals.length; j++) if (overlap(b, goals[j].box) && (!goals[j].stand || p.ground)) hit.add(j);
    const moved = mac.kind === 'walk' ? i * DT >= mac.t || airborne : airborne;
    if (moved && p.ground && Math.abs(p.vx) < 1) return { node: nodeOf(m, p), t: i * DT, p, hit };
  }
  return null;
}

const graphs = new Map();
/** The moves for one body size: every standing spot and where each macro takes him (best per target). */
export function graphFor(m, k) {
  const key = `${m.name}|${k}`;
  if (graphs.has(key)) return graphs.get(key);
  const goals = goalsOf(m), nodes = new Map();
  for (let r = 0; r < m.R; r++) for (let c = 0; c < m.C; c++) if (standable(m, c, r, k)) nodes.set(nodeId(m, c, r), { c, r, edges: [], touch: new Map() });
  for (const [id, n] of nodes) {
    const p0 = restP(n.c, n.r, k), best = new Map();
    for (const mac of MACROS) {
      const res = simMacro(m, p0, mac, goals);
      if (!res) continue;
      const w = WEIGHT[mac.kind] + res.t * 0.05;
      res.hit.forEach((j) => { if (!(n.touch.get(j) <= w)) n.touch.set(j, w); });
      if (res.node === id || !nodes.has(res.node)) continue;
      const old = best.get(res.node);
      if (!old || w < old.w) best.set(res.node, { to: res.node, w, mac, t: res.t });
    }
    n.edges = [...best.values()];
  }
  const into = new Map();
  for (const [id, n] of nodes) for (const e of n.edges) { if (!into.has(e.to)) into.set(e.to, []); into.get(e.to).push({ from: id, w: e.w, mac: e.mac }); }
  const g = { k, nodes, into, goals, dist: new Map() };
  graphs.set(key, g);
  return g;
}

/** Every spot's cost to touch goal `tag` (Infinity: can't). Cached per graph. */
export function distTo(m, k, tag) {
  const g = graphFor(m, k);
  if (g.dist.has(tag)) return g.dist.get(tag);
  const gi = g.goals.findIndex((q) => q.tag === tag);
  const dist = new Map([...g.nodes.keys()].map((id) => [id, Infinity])), open = [];
  if (gi >= 0) for (const [id, n] of g.nodes) { const w = n.touch.get(gi); if (w != null) { dist.set(id, w); open.push([id, w]); } }
  const done = new Set();
  while (open.length) {
    open.sort((a, b) => b[1] - a[1]);
    const [id, d] = open.pop();
    if (done.has(id) || d > dist.get(id)) continue;
    done.add(id);
    for (const { from, w } of g.into.get(id) || []) if (d + w < dist.get(from)) { dist.set(from, d + w); open.push([from, d + w]); }
  }
  g.dist.set(tag, dist);
  return dist;
}

/** Every spot he can get to from node `from` (moves only). */
export function reachableFrom(m, k, from) {
  const g = graphFor(m, k), seen = new Set([from]), q = [from];
  while (q.length) { const id = q.pop(); for (const e of g.nodes.get(id)?.edges || []) if (!seen.has(e.to)) { seen.add(e.to); q.push(e.to); } }
  return seen;
}

/** The best move from a spot towards a goal: the macro, or 'here' when a goal is touched from where he stands
 *  by a move (then that move), or null. */
export function bestMove(m, k, id, tag) {
  const g = graphFor(m, k), n = g.nodes.get(id);
  if (!n) return null;
  const dist = distTo(m, k, tag), gi = g.goals.findIndex((q) => q.tag === tag);
  let best = null, bw = Infinity;
  const direct = n.touch.get(gi);
  for (const e of n.edges) { const w = e.w + dist.get(e.to); if (w < bw) { bw = w; best = e; } }
  if (direct != null && direct <= bw) {
    // a macro that touches the goal from here: find it
    for (const mac of MACROS) { const r = simMacro(m, restP(n.c, n.r, k), mac, [g.goals[gi]]); if (r && r.hit.size) return { mac, to: r.node, touch: true }; }
  }
  return best ? { mac: best.mac, to: best.to, touch: false } : null;
}

/** Other good moves from a spot towards a goal, best first (for when the best one runs into a trap right now):
 *  each move whose way on is no more than `slack` dearer than the best. */
export function movesToward(m, k, id, tag, slack = 3) {
  const g = graphFor(m, k), n = g.nodes.get(id);
  if (!n) return [];
  const dist = distTo(m, k, tag), here = dist.get(id);
  return n.edges.map((e) => ({ mac: e.mac, to: e.to, w: e.w + dist.get(e.to) }))
    .filter((e) => Number.isFinite(e.w) && e.w <= here + slack && dist.get(e.to) < here + 1.5)
    .sort((a, b) => a.w - b.w);
}

// ── Gate states (section 2): the lever and the statue plate change the temple's shape ──
/** The actions that change the gates: each a goal tag to touch and the state it leads to. */
function actions(m, level, lever, held) {
  const out = [];
  m.levers.forEach((q, i) => out.push({ tag: `lever${i}`, lever: !lever, held }));
  if (canFreeze(level) && !held) m.holds.forEach((q, i) => out.push({ tag: `hold${i}`, lever, held: true }));
  return out;
}
/** Is the standing spot `id` inside goal `tag`'s box (he can act there: throw the lever, freeze on the plate)? */
export function atGoal(sm, k, id, tag) {
  const g = graphFor(sm, k), q = g.goals.find((x) => x.tag === tag), n = g.nodes.get(id);
  if (!q || !n) return false;
  const x = n.c * TILE + TILE / 2, y = n.r * TILE;
  return x >= q.box[0] && x <= q.box[2] && y >= q.box[1] && y <= q.box[3] + 0.5;
}
/** Spots standing inside a goal. */
function touchNodes(sm, k, tag) {
  return [...graphFor(sm, k).nodes.keys()].filter((id) => atGoal(sm, k, id, tag));
}

/** What to head for next to touch `want`, starting at node id with the gates in (lever, held): `want` itself
 *  when it can be reached as things stand, or the lever / statue plate that opens the way (searching up to
 *  `depth` gate changes ahead). Returns { tag, path: [tags] } or null. */
export function routeTo(base, level, k, id, lever, held, want, depth = 3) {
  const sm = stateMap(base, lever, held), d = distTo(sm, k, want).get(id);
  if (Number.isFinite(d)) return { tag: want, cost: d, path: [want] };
  if (depth <= 0) return null;
  let best = null;
  for (const a of actions(base, level, lever, held)) {
    const da = distTo(sm, k, a.tag).get(id);
    if (!Number.isFinite(da)) continue;
    const reach = reachableFrom(sm, k, id);
    const sm2 = stateMap(base, a.lever, a.held), g2 = graphFor(sm2, k);
    for (const n of touchNodes(sm, k, a.tag)) {
      if (!reach.has(n) || !g2.nodes.has(n)) continue;
      const r = routeTo(base, level, k, n, a.lever, a.held, want, depth - 1);
      if (r && (!best || da + 2 + r.cost < best.cost)) best = { tag: a.tag, cost: da + 2 + r.cost, path: [a.tag, ...r.path] };
      if (r) break;
    }
  }
  return best;
}

/** Every (spot, lever, held) he can get to from a start, at size k: moves, lever throws, a statue on the
 *  plate, and (any time) the statue melting. For the checker: Map key `${id}|${lever}|${held}`. */
export function reachStates(base, level, k, id0, lever0 = false, held0 = false) {
  const seen = new Map(), q = [[id0, lever0, held0]];
  const key = (id, l, h) => `${id}|${l ? 1 : 0}|${h ? 1 : 0}`;
  seen.set(key(id0, lever0, held0), [id0, lever0, held0]);
  const push = (id, l, h) => { const kk = key(id, l, h); if (!seen.has(kk) && graphFor(stateMap(base, l, h), k).nodes.has(id)) { seen.set(kk, [id, l, h]); q.push([id, l, h]); } };
  while (q.length) {
    const [id, l, h] = q.pop(), sm = stateMap(base, l, h), g = graphFor(sm, k), n = g.nodes.get(id);
    for (const e of n.edges) push(e.to, l, h);
    if (h) push(id, l, false);                                     // the statue melts
    for (const a of actions(base, level, l, h)) if (atGoal(sm, k, id, a.tag)) push(id, a.lever, a.held);
  }
  return seen;
}
/** Can goal `tag` be touched from (id, lever, held), using the gates as needed? */
export function canTouch(base, level, k, id, lever, held, tag) {
  for (const [, [n, l, h]] of reachStates(base, level, k, id, lever, held)) {
    const g = graphFor(stateMap(base, l, h), k), gi = g.goals.findIndex((x) => x.tag === tag);
    if (g.nodes.get(n).touch.has(gi)) return true;
  }
  return false;
}

// ── Section 3: where he lands when the floor goes from under him ──
/** Where he comes to rest, falling from standing at (c, r) with that tile gone (a false floor that gave way, a
 *  step that crumbled), in map sm at size k: a node id, or null if he never settles. */
export function landFrom(sm, c, r, k) {
  const t = sm.t.slice(); t[r * sm.C + c] = 0;
  const m2 = { ...sm, t }, p = { ...restP(c, r, k), ground: false };
  for (let i = 0; i < 600; i++) {
    stepPlayer(p, { dir: 0, jumpPress: false, jumpHeld: false }, m2);
    if (p.ground && Math.abs(p.vx) < 1) return nodeOf(sm, p);
  }
  return null;
}
