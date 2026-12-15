// ─────────────────────────────────────────────────────────────
//  EMERALD TEMPLE — fairness check.   Run:  node games/emerald-temple/check.mjs
//
//  For every level in levels.js this flies every move from every standing spot with the game's own
//  movement (plan.js → world.js) and proves that:
//    • the way in and the Emerald Door stand on solid floor, with room for him
//    • from ANYWHERE he can get to, at EVERY size (melting makes his jump lower, so the small man is the
//      hard case), the door and every glyph plate can still be reached: no wrong turn traps him
//    • every jade bead, dew lily and cool spring can be reached at full size
//    • the glyphs over the door name every plate once; from level 4 the order is not just 1, 2, 3
//    • the way in is in the shade or the open air (never a sunbeam), and no trap is within reach of it
//    • every spike trap sits on a floor; every dart wall's darts fly a corridor at least 3 tiles long,
//      with four tiles of air over it (room to jump a dart), and no dart wall fires at the way in or the door
//    • every level has somewhere cool on the way: shade, a spring or a dew lily
//    • section 2: the reach above counts the gates: he may throw the lever (any number of times), stand an
//      ice statue on the statue plate (from FREEZE_FROM), and the statue may melt at any moment, so no
//      lever throw and no melted statue can shut him away from the door. Levers and statue plates stand on
//      floors; a level marked needLever / needStatue has no way to the door without it; rolling stones roll a lane with four tiles of air over it and never through the way in or the door
//    • section 3: a stone guardian walks a beat at least 3 tiles long (no plate or lever on it) with six tiles of air over it (room to
//      jump it), never through the way in or the door, never onto a false floor or a crumbling step; wherever
//      a false floor gives way or a crumbling step falls, he lands somewhere the door and every plate can still
//      be reached from (the planner never counts on a false floor: to it they are air)
//  Exit code 1 if any level fails.
// ─────────────────────────────────────────────────────────────
import { TILE, STAGES, tileAt, isFloor, SUN, SHADE, SPRING, ROCK, bodyH, TempleSim, STONE_P, STONE_R, stateMap, FREEZE_FROM, GUARD_BEAT } from './world.js';
import { ALL_MAPS } from './levels.js';
import { graphFor, distTo, reachableFrom, nodeId, standable, reachStates, canTouch, landFrom } from './plan.js';

let bad = 0;
const setGatesFor = (sim, m, l, h) => { sim.m.t.set(stateMap(m, l, h).t); };
const fail = (m, msg) => { bad++; console.log(`✗ ${m.name}: ${msg}`); };
const t0 = Date.now();
let spots = 0, moves = 0;

ALL_MAPS().forEach((m, li) => {
  const level = li + 1, at = (o) => [Math.floor(o.x / TILE), Math.round(o.y / TILE)];
  const [sc, sr] = at(m.spawn), [dc, dr] = at(m.exit);
  for (const k of STAGES.map((s) => s.k)) {
    if (!standable(m, sc, sr, k)) fail(m, `the way in has no room at size ${k}`);
    if (!standable(m, dc, dr, k)) fail(m, `the door has no room at size ${k}`);
  }
  // the glyphs
  const ids = m.plates.map((q) => q.id);
  if (m.order.length !== ids.length || ids.some((id) => !m.order.includes(id))) fail(m, `the glyphs over the door (${m.order}) don't name each plate (${ids}) once`);
  if (level >= 4 && m.order.every((id, i) => i === 0 || id > m.order[i - 1])) fail(m, 'from level 4 the order should not be just 1, 2, 3');
  for (const q of m.plates) if (!isFloor(tileAt(m, Math.floor(q.x / TILE), Math.round(q.y / TILE)))) fail(m, `plate ${q.id} is not on a floor`);
  // reach, at every size: from anywhere he can get to (in any gate state), every plate and the door
  const tags = ['door', ...m.plates.map((q) => `plate${q.id}`)];
  for (const k of STAGES.map((s) => s.k)) {
    const start = nodeId(m, sc, sr);
    for (const [l, h] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const g = graphFor(stateMap(m, l, h), k); if (!l && !h || m.gates.length) { spots += g.nodes.size; for (const n of g.nodes.values()) moves += n.edges.length; } }
    const all = reachStates(m, level, k, start);
    for (const tag of tags) {
      if (!canTouch(m, level, k, start, false, false, tag)) { fail(m, `${tag} can't be reached from the way in at size ${k}`); continue; }
      if (!m.gates.length) {                                       // no gates: one map, the quick way
        const dist = distTo(m, k, tag), stuck = [...reachableFrom(m, k, start)].find((id) => !(dist.get(id) < Infinity));
        if (stuck != null) fail(m, `at size ${k}, from the spot at column ${stuck % m.C}, row ${Math.floor(stuck / m.C)} the ${tag} can't be reached any more`);
        continue;
      }
      // with gates: from every (spot, lever, statue) he can get to, the tag can still be touched
      const ok = new Set();
      for (const [kk, [id, l, h]] of all) {
        if (ok.has(kk)) continue;
        if (canTouch(m, level, k, id, l, h, tag)) { ok.add(kk); continue; }
        fail(m, `at size ${k}, from column ${id % m.C}, row ${Math.floor(id / m.C)} (lever ${l ? 'thrown' : 'up'}, ${h ? 'a statue on the plate' : 'no statue'}) the ${tag} can't be reached any more`);
        break;
      }
    }
  }
  // section 2 pieces
  // a level meant to need the lever (or the statue) must really need it: no way to the door without
  const start0 = nodeId(m, sc, sr);
  if (m.needLever) for (const h of [0, 1]) if (distTo(stateMap(m, 0, h), 1, 'door').get(start0) < Infinity) fail(m, `the door can be reached without the lever (${h ? 'with' : 'without'} a statue)`);
  if (m.needStatue) for (const l of [0, 1]) if (distTo(stateMap(m, l, 0), 1, 'door').get(start0) < Infinity) fail(m, `the door can be reached without a statue (lever ${l ? 'thrown' : 'up'})`);
  if (level < FREEZE_FROM && m.holds.length) fail(m, `a statue plate before level ${FREEZE_FROM} (no freeze yet)`);
  for (const q of [...m.levers, ...m.holds]) if (!isFloor(tileAt(m, Math.floor(q.x / TILE), Math.round(q.y / TILE)))) fail(m, `a lever or statue plate at column ${Math.floor(q.x / TILE)} is not on a floor`);
  if (m.mouths.length) for (const [l, h] of [[0, 0], [1, 0], [0, 1]]) {
    const sim = new TempleSim(m, level);
    sim.p.dead = true; sim.lever = !!l;
    if (h) sim.statues.push({ x: -999, y: -999, h: 1, t: 1e9 });
    setGatesFor(sim, m, l, h);
    for (let i = 0; i < (STONE_P * 2.2) / (1 / 120); i++) {
      sim.step({ dir: 0 });
      for (const st of sim.stones) {
        if (st.vy !== 0) continue;                                  // (falling: judged where it lands)
        const c = Math.floor(st.x / TILE), r = Math.floor(st.y / TILE);
        for (let rr = r - 3; rr <= r; rr++) if (tileAt(sim.m, c, rr) === ROCK) { fail(m, `a rolling stone at column ${c}, row ${r} has under four tiles of air over it`); st.dead = true; i = 1e9; break; }
        for (const o of [m.spawn, m.exit]) if (Math.abs(st.x - o.x) < TILE * 1.5 && Math.abs(st.y + STONE_R - o.y) < 4) { fail(m, `a rolling stone rolls through ${o === m.spawn ? 'the way in' : 'the door'}`); i = 1e9; break; }
      }
    }
  }
  // section 3 pieces
  for (const q of m.guards) {
    const r = q.r, open = (c) => isFloor(tileAt(m, c, r)) && !m.crumbs.some((o) => o.c === c && o.r === r) && tileAt(m, c, r - 1) !== ROCK && tileAt(m, c, r - 2) !== ROCK;
    if (!open(q.c)) { fail(m, `a stone guardian at column ${q.c} is not on a floor`); continue; }
    let a = q.c, b = q.c;
    while (open(a - 1) && q.c - a < GUARD_BEAT / TILE + 0.5) a--;
    while (open(b + 1) && b - q.c < GUARD_BEAT / TILE + 0.5) b++;
    if (b - a + 1 < 3) fail(m, `a stone guardian at column ${q.c} has under 3 tiles to walk`);
    for (let c = a; c <= b; c++) for (let rr = r - 6; rr < r; rr++) if (tileAt(m, c, rr) === ROCK) { fail(m, `a stone guardian's floor (row ${r}) has under six tiles of air at column ${c}`); c = b + 1; break; }
    for (const o of [m.spawn, m.exit]) if (Math.round(o.y / TILE) === r && Math.floor(o.x / TILE) >= a - 1 && Math.floor(o.x / TILE) <= b + 1) fail(m, `a stone guardian walks through ${o === m.spawn ? 'the way in' : 'the door'}`);
    for (const o of [...m.plates, ...m.levers, ...m.holds]) if (Math.round(o.y / TILE) === r && Math.floor(o.x / TILE) >= a && Math.floor(o.x / TILE) <= b) fail(m, `a stone guardian walks over a plate or lever at column ${Math.floor(o.x / TILE)}`);
    for (const f of [...m.falses, ...m.crumbs]) if (f.r === r && f.c >= a - 1 && f.c <= b + 1) fail(m, `a stone guardian walks next to a false floor or crumbling step at column ${f.c}`);
  }
  for (const [what, list] of [['false floor', m.falses], ['crumbling step', m.crumbs]]) for (const f of list) {
    for (const k of STAGES.map((s) => s.k)) for (const [l, h] of m.gates.length ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0]]) {
      const sm = stateMap(m, l, h), id = landFrom(sm, f.c, f.r, k);
      if (id == null || !graphFor(sm, k).nodes.has(id)) { fail(m, `falling through the ${what} at column ${f.c}, row ${f.r} (size ${k}) he lands nowhere he can stand`); continue; }
      for (const tag of tags) if (!canTouch(m, level, k, id, !!l, !!h, tag)) { fail(m, `after the ${what} at column ${f.c}, row ${f.r} gives way (size ${k}) the ${tag} can't be reached`); break; }
    }
    for (const o of [m.spawn, m.exit]) if (Math.round(o.y / TILE) === f.r && Math.abs(Math.floor(o.x / TILE) - f.c) <= 1) fail(m, `a ${what} at the ${o === m.spawn ? 'way in' : 'door'}`);
  }
  // the extras at full size
  const full = STAGES[STAGES.length - 1].k, g = graphFor(m, full), start = nodeId(m, sc, sr);
  for (const q of g.goals) if (!q.tag.startsWith('door') && !q.tag.startsWith('plate') && !canTouch(m, level, full, start, false, false, q.tag)) fail(m, `${q.tag} can't be reached`);
  // the way in: cool and safe
  if (tileAt(m, sc, sr - 1) === SUN || tileAt(m, sc, sr - 2) === SUN) fail(m, 'the way in is in a sunbeam');
  for (const s of m.spikes) {
    if (!isFloor(tileAt(m, Math.floor(s.x / TILE), Math.round(s.y / TILE)))) fail(m, `the spike trap at ${Math.floor(s.x / TILE)} is not on a floor`);
    if (Math.abs(s.y - m.spawn.y) < 2 && Math.abs(s.x - m.spawn.x) < 4 * TILE) fail(m, 'a spike trap right by the way in');
    if (Math.abs(s.y - m.exit.y) < 2 && Math.abs(s.x - m.exit.x) < 2 * TILE) fail(m, 'a spike trap right by the door');
  }
  for (const d of m.darts) {
    const end = d.end ?? (() => { const r = Math.floor(d.y / TILE); let c = Math.floor((d.x + d.dir * 2) / TILE); while (c >= 0 && c < m.C && tileAt(m, c, r) !== ROCK) c += d.dir; return d.dir > 0 ? c * TILE : (c + 1) * TILE; })();
    if (Math.abs(end - d.x) < 3 * TILE) fail(m, `a dart wall at row ${Math.floor(d.y / TILE)} has a corridor under 3 tiles`);
    const hitsY = (o) => o.y - bodyH(1) < d.y && o.y > d.y;
    const between = (x) => (d.dir > 0 ? x > d.x && x < end : x < d.x && x > end);
    if (hitsY(m.spawn) && between(m.spawn.x)) fail(m, 'a dart wall fires through the way in');
    if (hitsY(m.exit) && between(m.exit.x)) fail(m, 'a dart wall fires through the door');
    // room to jump the darts: four tiles of air over the dart's line all along it
    const dr = Math.floor(d.y / TILE);
    for (let c = Math.floor(Math.min(d.x, end) / TILE); c < Math.ceil(Math.max(d.x, end) / TILE); c++)
      for (let r = dr - 3; r <= dr; r++) if (tileAt(m, c, r) === ROCK) { fail(m, `a dart wall at row ${dr} has under four tiles of headroom at column ${c}`); r = dr + 1; c = m.C; }
  }
  // somewhere cool
  let cool = m.lilies.length > 0;
  for (let i = 0; i < m.t.length && !cool; i++) if (m.t[i] === SHADE || m.t[i] === SPRING) cool = true;
  if (!cool) fail(m, 'nowhere cool on the way (no shade, spring or lily)');
});

console.log(bad ? `\n${bad} problem(s)` : `OK — ${ALL_MAPS().length} levels, ${spots} standing spots and ${moves} moves checked at every size (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
process.exit(bad ? 1 : 0);
