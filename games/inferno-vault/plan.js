// ─────────────────────────────────────────────────────────────
//  INFERNO VAULT — the route planner (pure). Adapted from Magma Escape's: it flies the real
//  stepPlayer() (world.js → ../magma-escape/world.js), so what it finds is exactly what a player
//  can do. Lava is a no-go; the goal is the vault door at the bottom.
//
//  check.mjs uses it to prove every level can be crossed from the start to the door at every
//  size, and that every shard and opal can be reached. The bots use it as their sense of
//  direction (bestMove), and add the stealth themselves (bot.js).
//
//  A node is a standing spot: column c on top of floor row r. Moves ("macros") start from rest:
//  a jump (an optional run-up, how long ↑ is held, a change of direction in the air), a walk
//  along the floor, a drop off an edge with steering, or (on the freeze levels, m.freeze) a
//  FREEZE that turns the lava pool in front into an ice bridge, then a walk across it.
//  The graph is built on the map as drawn (lava as lava); a bot standing on a level with ice
//  bridges passes the level's live tiles to simMacro.
//  A level with an ember key has two plans (planMap): before the key, the goal is the key and the
//  gates are shut; after it, the goal is the door and the gates are open.
//  The crown lock (puzzles, section 1): planMap(m, keyGot, goal) plans to a crown jewel or a socket
//  instead of the door (goal: a box to touch, and a tag naming it), on its own copy of the graph.
//  Freeze-and-switch (section 2): planMap(…, sw) plans with the switches thrown (sw.lever over or back,
//  sw.held a plate held down by a statue): the lever and plate gates as they then stand. A lever or a
//  plate can be a goal too. crownSolve (check.mjs, the bot) works out which switch states can be
//  reached from where, and from where every goal can still be reached.
//  Hidden routes (section 3): cracked walls and false floors are planned as open (he can always break
//  one he stands by, and stand on the other until it gives way); the bot does the breaking. A false
//  floor only opens from above: planMap(…, ff) names the ones still whole, and no move rises up
//  through those (the bot passes them; check.mjs plans as if each had given way when he went through it).
// ─────────────────────────────────────────────────────────────
import { TILE, DT, ROCK, AIR, isFloor, tileAt, stepPlayer, bodyH, atExit, playerBox, overlap, inLava, STAGES, freezeBox, lavaToFreeze, keyBox, jewelBox, socketBox, leverBox, tabletBox, switchTiles, PLATE_HW } from './world.js';

/** The map to plan on: as drawn, or for a level with a key, "to the key, gates shut" / "to the door, gates open".
 *  goal (a crown jewel { kind: 'jewel', id } or a socket { kind: 'socket', id }): plan to touch it instead. */
export function planMap(m, keyGot, goal = null, sw = null, ff = null) {
  if (m.cracked?.length || m.falseFloors?.length) {                                         // the routes behind cracked walls and false floors are routes
    if (!m._secrets) { const t = m.t.slice(); for (const i of [...m.cracked, ...m.falseFloors]) t[i] = AIR; m._secrets = { ...m, t, name: `${m.name} #secrets`, cracked: [], falseFloors: [], _sw: null, _open: null, _toKey: null, _goals: null, _secrets: null, _ff: null }; }
    m = m._secrets;
    if (ff?.length) {                                                                        // false floors still whole: no rising up through them
      const tag = ff.join('.'), cache = (m._ff ||= new Map());
      if (!cache.has(tag)) cache.set(tag, { ...m, _falseUp: new Set(ff), name: `${m.name} #ff${tag}`, _sw: null, _open: null, _toKey: null, _goals: null, _ff: null });
      m = cache.get(tag);
    }
  }
  if (sw && (sw.lever || sw.held) && (m.levers.length || m.plates.length)) {                // the switches thrown
    const tag = swTag(sw), cache = (m._sw ||= new Map());
    if (!cache.has(tag)) cache.set(tag, { ...m, t: switchTiles(m, m.t.slice(), sw.lever, sw.held), name: `${m.name} #${tag}`, _sw: null, _open: null, _toKey: null, _goals: null });
    m = cache.get(tag);
  }
  let base = m;
  if (m.key) {
    if (keyGot) {
      if (!m._open) { const t = m.t.slice(); for (const i of m.gates) t[i] = AIR; m._open = { ...m, t, name: `${m.name} #open`, key: null, gates: [], _goals: null, _toKey: null }; }   // (its own goal plans: never the gates-shut ones)
      base = m._open;
    } else if (!goal) return (m._toKey ||= { ...m, name: `${m.name} #key`, goalKey: true });
  }
  if (!goal) return base;
  const tag = `${goal.kind}${goal.id}`, cache = (base._goals ||= new Map());
  if (!cache.has(tag)) {
    const list = { jewel: m.jewels, socket: m.sockets, lever: m.levers, plate: m.plates, tablet: m.tablets }[goal.kind], q = list.find((o) => o.id === goal.id);
    const box = goal.kind === 'jewel' ? jewelBox(q) : goal.kind === 'socket' ? socketBox(q) : goal.kind === 'lever' ? leverBox(q) : goal.kind === 'tablet' ? tabletBox(q) : [q.x - PLATE_HW, q.y - 30, q.x + PLATE_HW, q.y];
    cache.set(tag, { ...base, name: `${base.name} #${tag}`, goalKey: false, goalBox: box, goalStand: goal.kind === 'socket' || goal.kind === 'lever' || goal.kind === 'tablet', goalParent: base, goalTag: tag });   // (a socket or lever: standing at it, to slash it)
  }
  return cache.get(tag);
}
/** The targets of the crown lock, in a sensible order for a solver: every jewel, then the sockets in
 *  the order the runes give. */
export const crownGoals = (m) => [...m.jewels.map((j) => ({ kind: 'jewel', id: j.id })), ...m.order.map((id) => ({ kind: 'socket', id })), ...m.tablets.map((q) => ({ kind: 'tablet', id: q.id }))];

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
  for (const d1 of [-1, 1]) for (const t of [0.35, 0.7, 1.05, 1.5]) out.push({ kind: 'freeze', d1, t });
  return out;
})();
const WEIGHT = { jump: 1, walk: 0.25, drop: 0.6, freeze: 1.6 };

/** The input a macro gives on its frame i (airborne: he has left the ground at some point). */
export function macroInput(mac, i, p, airborne) {
  const landed = airborne && p.ground;
  if (mac.kind === 'walk') return { dir: i * DT < mac.t && !airborne ? mac.d1 : 0, jumpPress: false, jumpHeld: false };
  if (mac.kind === 'freeze') return { dir: i * DT < mac.t && !airborne ? mac.d1 : 0, jumpPress: false, jumpHeld: false, freezePress: i === 0 };
  if (mac.kind === 'drop') return { dir: landed ? 0 : airborne && p.air > 0.1 ? mac.d2 : mac.d1, jumpPress: false, jumpHeld: false };
  const i0 = Math.round(mac.pre / DT), held = Math.round(mac.hold / DT), air = (i - i0) * DT;
  return {
    dir: landed ? 0 : i < i0 ? mac.d1 : air >= mac.ts ? mac.d2 : mac.d1,
    jumpPress: i === i0, jumpHeld: i >= i0 && i < i0 + held,
  };
}

/** A standing spot: floor at (c, r) with room for a body of size k above it (ledges overhead don't block). */
export function standable(m, c, r, k) {
  if (c <= 0 || c >= m.C - 1 || !isFloor(tileAt(m, c, r))) return false;
  const need = Math.ceil(bodyH(k) / TILE);
  for (let i = 1; i <= need; i++) if (tileAt(m, c, r - i) === ROCK) return false;
  return true;
}
export const nodeId = (m, c, r) => r * m.C + c;
export const nodeOf = (m, p) => nodeId(m, Math.floor(p.x / TILE), Math.round(p.y / TILE));

/**
 * Fly one macro from player state p0 (copied). Returns { exit, node, t, p, items } or null (lava, or never settles).
 * tiles: the level's live tiles (ice bridges), if not the map as drawn. A freeze macro freezes first (null if
 * there is no lava in reach to freeze).
 */
export function simMacro(m, p0, mac, items = null, tiles = null, targets = null) {
  const p = { ...p0, atk: null, kbT: 0, buffer: 0, coyote: p0.ground ? 0.09 : 0 };
  if (tiles) m = { ...m, t: tiles };
  if (mac.kind === 'freeze') {
    const t = m.t.slice(), ice = lavaToFreeze(m, t, freezeBox(p, mac.d1, false), p);
    if (!ice.length && !tiles) return null;                 // (on the live tiles a freeze also holds an ice bridge that is there already)
    for (const i of ice) t[i] = ROCK;
    m = { ...m, t }; p.face = mac.d1;
  }
  let airborne = false, touched = false;
  const got = items ? new Set() : null, hit = targets ? new Set() : null, up = m._falseUp;
  for (let i = 0; i < 420; i++) {
    stepPlayer(p, macroInput(mac, i, p, airborne), m);
    if (!p.ground) airborne = true;
    if (inLava(m, p)) return null;
    if (up && p.vy < 0 && throughFalseFloor(m, p, up)) return null;      // up through a false floor: no
    if (got) { const b = playerBox(p); items.forEach((q, j) => { if (overlap(b, [q.x - 10, q.y - 10, q.x + 10, q.y + 10])) got.add(j); }); }
    if (hit) { const b = playerBox(p); targets.forEach((q, j) => { if (overlap(b, q.box) && (!q.stand || p.ground)) hit.add(j); }); }
    if (m.goalBox) { if (overlap(playerBox(p), m.goalBox) && (!m.goalStand || p.ground)) touched = true; }   // (a goal touched on the way counts once he has landed safely)
    else if (m.goalKey ? overlap(playerBox(p), keyBox(m.key)) : p.ground && atExit(p, m)) return { exit: true, node: EXIT, t: i * DT, p, items: got, hit };
    const moved = mac.kind === 'walk' || mac.kind === 'freeze' ? i * DT >= mac.t || airborne : airborne;
    if ((moved || (touched && m.goalStand)) && p.ground && Math.abs(p.vx) < 1) return touched ? { exit: true, node: EXIT, t: i * DT, p, items: got, hit } : { exit: false, node: nodeOf(m, p), t: i * DT, p, items: got, hit };
  }
  return null;
}

/** Is any part of him inside one of the false floors (tile indexes in `up`)? */
function throughFalseFloor(m, p, up) {
  const [x0, y0, x1, y1] = playerBox(p);
  for (let r = Math.floor(y0 / TILE); r <= Math.floor((y1 - 0.01) / TILE); r++)
    for (let c = Math.floor(x0 / TILE); c <= Math.floor((x1 - 0.01) / TILE); c++) if (up.has(r * m.C + c)) return true;
  return false;
}

/** Everything to collect on a map (shards first, then opals). */
export const itemsOf = (m) => [...m.shards, ...m.opals];
/** Everything the crown lock and the switches have him touch: jewels, sockets, levers, plates (tag + box). */
export const targetsOf = (m) => [
  ...m.jewels.map((q) => ({ tag: `jewel${q.id}`, box: jewelBox(q) })), ...m.sockets.map((q) => ({ tag: `socket${q.id}`, box: socketBox(q), stand: true })),
  ...m.levers.map((q) => ({ tag: `lever${q.id}`, box: leverBox(q), stand: true })), ...m.plates.map((q) => ({ tag: `plate${q.id}`, box: [q.x - PLATE_HW, q.y - 30, q.x + PLATE_HW, q.y] })),
  ...m.tablets.map((q) => ({ tag: `tablet${q.id}`, box: tabletBox(q), stand: true })),
];
/** A goal's graph, worked out from its parent map's graph (the moves are the same; only the end differs):
 *  each spot's distance to a move that touches the goal on the way. */
function goalGraph(m, k) {
  const pg = graphFor(m.goalParent, k), idx = pg.targets.findIndex((q) => q.tag === m.goalTag);
  if (pg.goalDist.has(idx)) return pg.goalDist.get(idx);
  const dist = new Map([...pg.nodes.keys()].map((id) => [id, Infinity])), open = [];
  for (const [id, n] of pg.nodes) { const w = n.touch.get(idx); if (w != null) { dist.set(id, w); open.push([id, w]); } }
  const done = new Set();
  while (open.length) {
    open.sort((a, b) => b[1] - a[1]);
    const [id, d] = open.pop();
    if (done.has(id) || d > dist.get(id)) continue;
    done.add(id);
    for (const { from, w } of pg.into.get(id) || []) if (d + w < dist.get(from)) { dist.set(from, d + w); open.push([from, d + w]); }
  }
  const g = { k, nodes: pg.nodes, dist, targets: pg.targets };
  pg.goalDist.set(idx, g);
  return g;
}

/** The graph for one body size: every standing spot, the moves between them, each spot's distance (in moves) to the door. */
const graphs = new Map();
export function graphFor(m, k) {
  const key = `${m.name}|${k}|${m.freeze ? 'F' : ''}`;
  if (graphs.has(key)) return graphs.get(key);
  if (m.goalBox && m.goalParent) { const g = goalGraph(m, k); graphs.set(key, g); return g; }
  const nodes = new Map(), items = itemsOf(m), targets = targetsOf(m);
  for (let r = 0; r < m.R; r++) for (let c = 0; c < m.C; c++) if (standable(m, c, r, k)) nodes.set(nodeId(m, c, r), { c, r, edges: [], items: new Set(), touch: new Map() });
  for (const [id, n] of nodes) {
    const p0 = { x: n.c * TILE + TILE / 2, y: n.r * TILE, vx: 0, vy: 0, face: 1, ground: true, coyote: 0, buffer: 0, jumpHeld: false, jumped: false, air: 0, kbT: 0, k, atk: null };
    const best = new Map();
    for (const mac of MACROS) {
      if (mac.kind === 'freeze' && !m.freeze) continue;
      const res = simMacro(m, p0, mac, items, null, targets);
      if (!res) continue;
      res.items.forEach((j) => n.items.add(j));
      const wt = WEIGHT[mac.kind] + res.t * 0.05;
      res.hit.forEach((j) => { if (!(n.touch.get(j) <= wt)) n.touch.set(j, wt); });
      if (res.node !== EXIT && (res.node === id || !nodes.has(res.node))) continue;
      const w = WEIGHT[mac.kind] + res.t * 0.05, old = best.get(res.node);
      if (!old || w < old.w) best.set(res.node, { to: res.node, w, mac, t: res.t });
    }
    n.edges = [...best.values()];
  }
  const dist = new Map([...nodes.keys()].map((id) => [id, Infinity]));
  const into = new Map([[EXIT, []], ...[...nodes.keys()].map((id) => [id, []])]);
  for (const [id, n] of nodes) for (const e of n.edges) into.get(e.to).push({ from: id, w: e.w });
  const open = [[EXIT, 0]], done = new Set();
  while (open.length) {
    open.sort((a, b) => b[1] - a[1]);
    const [id, d] = open.pop();
    if (done.has(id)) continue;
    done.add(id);
    for (const { from, w } of into.get(id)) if (d + w < dist.get(from)) { dist.set(from, d + w); open.push([from, d + w]); }
  }
  const g = { k, nodes, dist, into, targets, goalDist: new Map() };
  graphs.set(key, g);
  return g;
}

/** Spots reachable from the start (following the moves forward). */
export function reachableFrom(m, g, start) {
  const seen = new Set([start]), q = [start];
  let exit = false;
  while (q.length) {
    const n = g.nodes.get(q.pop());
    if (!n) continue;
    for (const e of n.edges) {
      if (e.to === EXIT) { exit = true; continue; }
      if (!seen.has(e.to)) { seen.add(e.to); q.push(e.to); }
    }
  }
  return { seen, exit };
}

/** The bots' next move from exactly where he stands: the macro that lands closest (in moves) to the door. */
export function bestMove(m, p, filter = null) {
  const g = graphFor(m, p.k);
  let best = null;
  for (const mac of MACROS) {
    if (filter && !filter(mac)) continue;
    if (mac.kind === 'freeze' && !m.freeze) continue;
    const res = simMacro(m, p, mac);
    if (!res) continue;
    const d = res.exit ? -1 : g.dist.get(res.node) ?? Infinity;
    if (d === Infinity) continue;
    const score = d + res.t * 0.01;
    if (!best || score < best.score) best = { mac, to: res.node, d, score, t: res.t, end: res.p };
  }
  return best;
}

export const distHere = (m, p) => graphFor(m, p.k).dist.get(nodeOf(m, p)) ?? Infinity;
export const SIZES = STAGES.map((s) => s.k);

/** The switch states of a level: each lever back or over (sw.lever, a bit each), plates held (by a
 *  statue) or not. A timed lever is always back in a state: pulling it opens a window (switchReach). */
export const switchStates = (m) => {
  const masks = [0];
  for (const q of m.levers) if (!q.timed) for (const x of [...masks]) masks.push(x | q.bit);
  const out = masks.map((lever) => ({ lever, held: false }));
  if (m.plates.length) out.push(...masks.map((lever) => ({ lever, held: true })));
  return out;
};
export function swTag(sw) { return `L${sw.lever || 0}${sw.held ? 'H' : ''}`; }
/** How much of a timed lever's time a fair route may take (the rest is slack for a person). */
export const WINDOW_FAIR = 0.65;
/** What pulling a lever costs him in a timed window (s). */
export const LEVER_T = 0.35;
/** A guard's patrol crosses the plate (so it can be frozen into a statue on it). */
export const plateHasGuard = (m, q) => m.guards.some((g) => g.kind !== 'sentinel' && Math.abs(g.y - q.y) < 3 && g.x0 - PLATE_HW <= q.x && g.x1 + PLATE_HW >= q.x);
/** The standing spot at a lever or a plate (its floor tile). */
export const spotOf = (m, q) => nodeId(m, q.c, q.r + 1);

/**
 * The switches, worked out for one body size k: which switch states can be reached, standing where
 * (reach), and for a goal, from where (in which state) it can still be reached, throwing switches on
 * the way if need be (can). A lever swings both ways; a plate, once a statue holds it, stays held.
 * goal: null for the door, or a crown goal ({ kind, id }); keyGot as in planMap.
 */
export function switchReach(m, k, start, keyGot = true) {
  const states = switchStates(m), reach = new Map(states.map((sw) => [swTag(sw), new Set()]));
  const graph = (sw, goal = null) => { const pm = planMap(m, keyGot, goal, sw); return { pm, g: graphFor(pm, k) }; };
  const grow = (sw, from) => {
    const R = reach.get(swTag(sw)), base = graph(sw);
    let added = false;
    for (const f of [from].flat()) {
      if (R.has(f) && f !== start) continue;
      const { seen } = reachableFrom(base.pm, base.g, f);
      for (const id of seen) if (!R.has(id)) { R.add(id); added = true; }
    }
    return added;
  };
  // a timed lever pulled in state sw: where he can get before it swings back (WINDOW_FAIR of its time),
  // throwing the other levers on the way if need be (LEVER_T s each), and which targets (and the door) he
  // touches on the way. Each spot comes with the levers as he left them (then the timed one swings back).
  const windows = new Map(), untimed = m.levers.filter((o) => !o.timed);
  const windowOf = (sw, q) => {
    const key = `${swTag(sw)}|${q.id}`;
    if (windows.has(key)) return windows.get(key);
    const limit = m.timer * WINDOW_FAIR, from = spotOf(m, q), k0 = `${sw.lever}|${from}`;
    const at = new Map([[k0, 0]]), open = [[sw.lever, from, 0]], touch = new Set(), spots = [];
    let exit = false, targets = null;
    while (open.length) {
      open.sort((a, b) => b[2] - a[2]);
      const [mask, id, t] = open.pop();
      if (t > at.get(`${mask}|${id}`)) continue;
      const { g } = graph({ lever: mask | q.bit, held: sw.held }), n = g.nodes.get(id);
      targets ||= g.targets;
      if (!n) continue;
      if (graph({ lever: mask, held: sw.held }).g.nodes.has(id)) spots.push([mask, id]);   // (not inside a gate that shuts behind the window: he steps out of it)
      n.touch.forEach((_, j) => touch.add(`${mask}|${j}`));
      const go = (m2, id2, t2) => { const kk = `${m2}|${id2}`; if (t2 <= limit && !(t2 >= at.get(kk))) { at.set(kk, t2); open.push([m2, id2, t2]); } };
      for (const e of n.edges) { if (e.to === EXIT) { if (t + (e.t ?? 1) <= limit) exit = true; continue; } go(mask, e.to, t + (e.t ?? 1)); }
      for (const o of untimed) if (spotOf(m, o) === id) go(mask ^ o.bit, id, t + LEVER_T);
    }
    const w = { spots, touch, exit, targets: targets || [] };
    windows.set(key, w);
    return w;
  };
  const windowTouches = (w, tag) => { const j = w.targets.findIndex((o) => o.tag === tag); return j >= 0 && [...w.touch].some((x) => x.endsWith(`|${j}`)); };
  grow(states[0], start);
  for (let pass = 0; pass < 12; pass++) {
    let more = false;
    for (const sw of states) {
      const R = reach.get(swTag(sw));
      if (!R.size) continue;
      for (const q of m.levers) {
        const { g } = graph(sw, { kind: 'lever', id: q.id });
        if (![...R].some((id) => Number.isFinite(g.dist.get(id)))) continue;
        if (q.timed) { for (const [mask, id] of windowOf(sw, q).spots) more = grow({ ...sw, lever: mask }, id) || more; }
        else more = grow({ ...sw, lever: sw.lever ^ q.bit }, spotOf(m, q)) || more;
      }
      if (!sw.held) for (const q of m.plates) {
        if (!plateHasGuard(m, q)) continue;
        const { g } = graph(sw, { kind: 'plate', id: q.id });
        if ([...R].some((id) => Number.isFinite(g.dist.get(id)))) more = grow({ ...sw, held: true }, spotOf(m, q)) || more;
      }
    }
    if (!more) break;
  }
  const can = (goal) => {
    const tag = goal ? `${goal.kind}${goal.id}` : null;
    const ok = new Map(states.map((sw) => { const { g } = graph(sw, goal); return [swTag(sw), new Set([...g.dist].filter(([, d]) => Number.isFinite(d)).map(([id]) => id))]; }));
    for (let pass = 0; pass < 12; pass++) {
      let more = false;
      for (const sw of states) {
        const S = ok.get(swTag(sw)), fromSpot = (to, spot) => ok.get(swTag(to)).has(spot);
        const via = [];
        for (const q of m.levers) {
          if (!q.timed) { if (fromSpot({ ...sw, lever: sw.lever ^ q.bit }, spotOf(m, q))) via.push({ kind: 'lever', id: q.id }); continue; }
          if (S.has(spotOf(m, q))) continue;
          const w = windowOf(sw, q);
          if ((tag ? windowTouches(w, tag) : w.exit) || w.spots.some(([mask, id]) => ok.get(swTag({ ...sw, lever: mask })).has(id))) via.push({ kind: 'lever', id: q.id });
        }
        if (!sw.held) for (const q of m.plates) if (plateHasGuard(m, q) && fromSpot({ ...sw, held: true }, spotOf(m, q))) via.push({ kind: 'plate', id: q.id });
        for (const v of via) { const { g } = graph(sw, v); for (const [id, d] of g.dist) if (Number.isFinite(d) && !S.has(id)) { S.add(id); more = true; } }
      }
      if (!more) break;
    }
    return ok;
  };
  return { states, reach, can, windowOf, windowTouches };
}

/** From where (in which switch state) a goal can be reached, throwing switches on the way: the `can`
 *  of switchReach, cached per map, size and goal (it does not depend on where he started). */
const cans = new Map();
const reaches = new Map();
const reachOf = (m, k, keyGot) => {
  const key = `${m.name}|${k}|${keyGot}`;
  if (!reaches.has(key)) reaches.set(key, switchReach(m, k, nodeId(m, Math.floor(m.spawn.x / TILE), Math.round(m.spawn.y / TILE)), keyGot));
  return reaches.get(key);
};
export function canReach(m, k, goal, keyGot = true) {
  const key = `${m.name}|${k}|${keyGot}|${goal ? goal.kind + goal.id : 'door'}`;
  if (!cans.has(key)) cans.set(key, reachOf(m, k, keyGot).can(goal));
  return cans.get(key);
}
/** A timed lever pulled in state sw: does the window get him to the goal, or somewhere it can be reached
 *  from once the lever is back (directly, in state sw)? (The bots ask before pulling one.) */
export function timedHelps(m, k, sw, q, goal, keyGot = true) {
  const R = reachOf(m, k, keyGot), still = { lever: sw.lever & ~timedBits(m), held: sw.held };
  const w = R.windowOf(still, q), tag = goal ? `${goal.kind}${goal.id}` : null;
  if (tag ? R.windowTouches(w, tag) : w.exit) return 'direct';
  if (w.spots.some(([mask, id]) => Number.isFinite(graphFor(planMap(m, keyGot, goal, { ...still, lever: mask }), k).dist.get(id)))) return 'direct';
  const ok = canReach(m, k, goal, keyGot);
  return w.spots.some(([mask, id]) => ok.get(swTag({ ...still, lever: mask }))?.has(id)) ? 'later' : false;
}
export const timedBits = (m) => m.levers.reduce((a, q) => (q.timed ? a | q.bit : a), 0);
