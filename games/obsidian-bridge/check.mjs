// node games/obsidian-bridge/check.mjs
// The level checker. For every bridge it proves:
//   1 · the level is sound: the anchors sit on the rock's surface (never inside it, never in the
//       air), the cart starts on the left cliff and the flag stands on the right one, the lava is
//       below everything, and the level lists the materials its own bridge uses
//   2 · our own bridge (levels.js `ours`) can be built with the real building rules, one beam at a
//       time from the anchors, every beam at most MAX_LEN long and out of the rock, inside the budget
//       with at least 5% to spare (its cost is the level's par)
//   3 · it gets the cart across with nothing snapping, no beam above 95% of its strength, and a
//       cart a quarter heavier gets across too
//   4 · the level needs a bridge: with none, or with our road and no struts, the cart ends in the
//       lava (the benchmark's mistake is that road on its own)
//   5 · (section 2) where a level brings in ICE or ROPE, it needs it: our bridge made of obsidian
//       instead goes over the budget (ice), and without its ropes it fails (rope); and our own bridge
//       never puts ice where it melts away before the cart is across
//   6 · (11 Dec 2026) the curve: no bridge has to be built almost exactly (the budget leaves at least
//       12% over the leanest bridge found by leaving struts out of ours, measure.mjs), and the last
//       three bridges are the three tightest of the game
import { LEVELS, FINAL_LEVEL } from './levels.js';
import { Design, cross, inRock, rockSegments, maxLen, meltRate, len, cartsOf, AXLE } from './physics.js';
import { measure } from './measure.mjs';

const problems = [];
const fail = (m) => problems.push(m);
let beams = 0, worst = 0, icy = 0, roped = 0;
const onRock = (L, p) => !inRock(L, p[0], p[1]) && rockSegments(L).some(([a, b]) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2));
  return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]) < 1e-6;
});
for (let n = 1; n <= FINAL_LEVEL; n++) {
  const L = LEVELS[n], tag = `bridge ${n} (${L.name})`;
  if (!L) { fail(`bridge ${n}: missing`); continue; }
  // 1
  for (const a of L.anchors) if (!onRock(L, a)) fail(`${tag}: the anchor at (${a}) is not on the rock's surface`);
  for (const c of cartsOf(L)) if (!onRock(L, [c.x, L.startY]) || !onRock(L, [c.x + AXLE, L.startY]) || c.x < 0) fail(`${tag}: a cart does not start on the left cliff, in the picture`);
  const flagTop = L.rock[1][0][1];
  if (!onRock(L, [L.flagX + 1.2, flagTop])) fail(`${tag}: the flag is not on the right cliff`);
  if (L.anchors.some((a) => a[1] >= L.lava) || L.startY >= L.lava) fail(`${tag}: something is in the lava`);
  for (const b of L.ours) if (!L.mats.includes(b.mat)) fail(`${tag}: its own bridge uses ${b.mat}, which the level does not have`);
  // 2
  const d = new Design(L), todo = [...L.ours];
  while (todo.length) {
    const i = todo.findIndex((b) => d.check(b.a, b.b, b.mat).ok);
    if (i < 0) { fail(`${tag}: its own bridge cannot be built: ${todo.map((b) => `(${b.a})-(${b.b}) ${d.check(b.a, b.b, b.mat).why}`).slice(0, 3).join('; ')}`); break; }
    const b = todo.splice(i, 1)[0];
    if (len(b.a, b.b) > maxLen(b.mat) + 1e-9) fail(`${tag}: a ${b.mat} ${len(b.a, b.b).toFixed(2)} m long`);
    d.place(b.a, b.b, b.mat);
  }
  beams += d.beams.length;
  if (d.cost() > L.budget * 0.95) fail(`${tag}: its own bridge costs ${d.cost()} of a budget of ${L.budget} (less than 5% to spare)`);
  // 3
  const r = cross(L, d), h = cross(L, d, { massScale: 1.25 });
  if (!r.ok) fail(`${tag}: its own bridge does not get the cart across (${r.why})`);
  else if (r.snapped) fail(`${tag}: ${r.snapped} beams of its own bridge snap`);
  else if (r.maxStrain > 0.95) fail(`${tag}: a beam of its own bridge takes ${Math.round(r.maxStrain * 100)}% of its strength`);
  if (!h.ok) fail(`${tag}: a cart a quarter heavier does not get across its own bridge (${h.why})`);
  worst = Math.max(worst, r.maxStrain);
  // 4
  const none = cross(L, new Design(L));
  if (none.ok) fail(`${tag}: the cart gets across with no bridge`);
  const road = new Design(L);
  for (const b of L.ours) if (b.mat === 'road') { const ok = road.check(b.a, b.b, b.mat).ok ? road.place(b.a, b.b, b.mat) : false; if (!ok) { const rev = { a: b.b, b: b.a }; road.place(rev.a, rev.b, b.mat); } }
  const rr = cross(L, road);
  if (rr.ok) fail(`${tag}: a road with no struts gets the cart across (the benchmark's mistake would not be one)`);
  // 5
  const first = (m) => !LEVELS.slice(1, n).some((q) => q.ours.some((b) => b.mat === m));     // the level that brings it in
  if (L.ours.some((b) => b.mat === 'ice') && first('ice')) {
    const obs = new Design({ ...L, budget: 1e9 }); for (const b of d.beams) obs.beams.push({ ...b, mat: b.mat === 'ice' ? 'beam' : b.mat });
    if (obs.cost() <= L.budget) fail(`${tag}: brings in ICE, but the same bridge in obsidian fits the budget (${obs.cost()} of ${L.budget})`);
  }
  if (L.ours.some((b) => b.mat === 'rope') && first('rope')) {
    const no = new Design(L); no.beams = d.beams.filter((b) => b.mat !== 'rope').map((b) => ({ ...b }));
    if (cross(L, no).ok) fail(`${tag}: brings in ROPE, but our bridge gets across without its ropes`);
  }
  for (const b of d.beams) if (b.mat === 'ice' && meltRate(L, (b.a[1] + b.b[1]) / 2) * 8 > 0.25) fail(`${tag}: our own bridge has ice at (${b.a})-(${b.b}), where it would lose more than a quarter of its strength in a crossing`);
  icy += d.beams.filter((b) => b.mat === 'ice').length; roped += d.beams.filter((b) => b.mat === 'rope').length;
}
// 6
const M = measure();
for (const note of M.notes) fail(note);
const rooms = M.levels.map((r) => r.room);
if (problems.length) { console.log(`✗ obsidian-bridge levels: ${problems.length} problem(s)`); for (const p of problems.slice(0, 30)) console.log('    ' + p); process.exit(1); }
console.log(`✓ obsidian-bridge levels — ${FINAL_LEVEL} bridges: anchors on the rock, the cart and the flag on their cliffs; our own bridge (${beams} beams in all) builds by the real rules inside every budget with room to spare, gets the cart across with no beam above ${Math.round(worst * 100)}% of its strength (and a cart a quarter heavier too); with no bridge, or a road and no struts, the cart ends in the lava; ${icy} ice struts kept out of the heat and ${roped} ropes, each needed where it is brought in; the budget leaves ${Math.round(Math.min(...rooms) * 100)}–${Math.round(Math.max(...rooms) * 100)}% over the leanest bridge found, the last three bridges the tightest`);
