// node games/obsidian-bridge/test.mjs
// Plays the real Obsidian Bridge headless (tools/lib/headless.mjs) and proves:
//   1 · every bridge can be finished after a real mistake: the benchmark's builder lays only the
//       road and presses GO (it snaps: a life lost), then builds the rest and gets across, with the
//       rules checked after every step
//   2 · the building rules: a beam starts from a joint or an anchor, is at most MAX_LEN long, never
//       goes into or through the rock, never takes the bridge over budget; the same two points with
//       another material swap it; ERASE and UNDO; tap-then-tap building; carrying on from the end
//   3 · the physics: with no bridge, or a road on its own, the cart ends in the lava (the road
//       snaps); the level's own bridge gets across with nothing snapping, and with a cart a quarter
//       heavier too; anchors never move; a snapped beam stays snapped
//   4 · lives: a failed crossing costs exactly one life and puts you back in the workshop with the
//       bridge as it was; STOP goes back without losing one; GO with nothing built does nothing
//   5 · points and stars: at par three stars and the bonus; well over par one star
//   6 · the picture: a frame draws without an error while building, crossing, falling and across
//   7 · phone buttons: inside the picture, clear of the screen's side edges, and each tap hits its
//       own button (one row of buttons on bridges 1–5, two rows with four materials)
//   8 · ICE and ROPE (section 2): ice melts at the lava's rate for its height (none HEAT m up or
//       more), loses its strength as it melts and snaps when it is gone, so ice under a road close to
//       the lava fails; a rope can be 4.5 m long (a strut 2.25), only ever pulls, and pushed it goes
//       slack and holds nothing
//  10 · POLISH (section 4): after a failed crossing the beams that broke are marked; the badges
//       First Try (across with the first GO, from bridge 2), Master Builder (three stars on five
//       bridges in one game) and Rope Walker (across on six ropes or more)
//   9 · HEAVY LOADS (section 3): a loaded cart is heavier and strains the bridge more; with two carts
//       the second sets off 1.2 s after the first, never runs into it, and the crossing is only
//       across when both are; the first parks past the flag to make room
import { loadGame, reporter, STEP } from '../../tools/lib/headless.mjs';
import { botPlay, why } from '../../tools/lib/bot-play.mjs';
import { LEVELS, FINAL_LEVEL } from './levels.js';
import { Design, cross, BridgeSim, MAX_LEN, MATS, beamCost, meltRate, HEAT, MELT, maxLen, cartsOf, CART_GO, AXLE } from './physics.js';

const G = await loadGame('obsidian-bridge');
const B = (await import('./bench.mjs')).default;
const t = reporter('obsidian-bridge');
const S = 30, TOP = 40, sx = (x) => x * S, sy = (y) => TOP + y * S;
const drag = (s, a, b) => { s.pointerDown(sx(a[0]), sy(a[1])); s.pointerMove(sx(b[0]), sy(b[1])); s.pointerUp(sx(b[0]), sy(b[1])); };
const tapBtn = (s, k) => { const q = s.game.btn[k]; s.tap(q.x + q.w / 2, q.y + q.h / 2); };
/** Lay a level's own bridge straight into the design (in an order where each beam starts at a joint). */
const buildOurs = (d, L, only = () => true) => {
  const todo = L.ours.filter(only);
  for (let guard = 0; todo.length && guard < 999; guard++) {
    const i = todo.findIndex((b) => d.hasJoint(b.a) || d.hasJoint(b.b));
    if (i < 0) break;
    const b = todo.splice(i, 1)[0]; d.place(b.a, b.b, b.mat);
  }
  return d;
};
const run = (s, secs, until) => { for (let i = 0; i < secs / STEP; i++) { s.tick(); if (until?.(s)) return true; } return false; };

// ── 1 · every bridge, after a real mistake ──
let runs = 0;
for (let level = 1; level <= FINAL_LEVEL; level++) {
  for (const seed of [1, 2]) {
    const r = botPlay(G, B, { level, seed });
    runs++;
    t.check(r.cleared, `bridge ${level} seed ${seed}: not finished after a real mistake (${why(r)})`);
    t.check(!r.broken, `bridge ${level} seed ${seed}: rule broken: ${r.broken}`);
    t.check(r.shell.livesLost === 1, `bridge ${level} seed ${seed}: the road-only mistake cost ${r.shell.livesLost} lives (it should cost one)`);
  }
}

// ── 2 · building ──
{
  const s = G.start({ seed: 1, level: 1 }), g = s.game, d = () => g.design;
  drag(s, [8, 6], [8, 7]);
  t.check(d().beams.length === 0, 'a beam started in mid-air (not from a joint)');
  drag(s, [6, 8], [8, 6]);
  t.check(d().beams.length === 0, `a ${Math.hypot(2, 2).toFixed(2)} m beam went in (at most ${MAX_LEN})`);
  drag(s, [6, 8], [5, 9]);
  t.check(d().beams.length === 0, 'a beam went into the rock');
  drag(s, [6, 8], [8, 8]);
  t.check(d().beams.length === 1 && d().beams[0].mat === 'road' && d().cost() === beamCost([6, 8], [8, 8], 'road'), `a 2 m road from an anchor did not go in (${d().beams.length} beams)`);
  t.check(g.sel && g.sel[0] === 8 && g.sel[1] === 8, 'after a beam, building does not carry on from its end');
  // tap the end: carries on from (8,8)
  s.tap(sx(10), sy(8));
  t.check(d().beams.length === 2, 'tapping a point after a beam did not lay the next one from its end');
  // the same two points with BEAM swap the material
  tapBtn(s, 'beam'); drag(s, [8, 8], [10, 8]);
  t.check(d().beams.length === 2 && d().beams.find((b) => b.a[0] === 8 && b.b[0] === 10)?.mat === 'beam', 'building over a road with BEAM did not swap it');
  tapBtn(s, 'undo');
  t.check(d().beams.find((b) => b.a[0] === 8 && b.b[0] === 10)?.mat === 'road', 'UNDO did not bring the road back');
  // tap one joint, then another
  tapBtn(s, 'beam'); s.tap(sx(6), sy(10)); s.tap(sx(7), sy(9));
  t.check(d().find([6, 10], [7, 9]) >= 0, 'tap a joint, then a point: no beam');
  // erase
  tapBtn(s, 'erase'); s.tap(sx(6.5), sy(9.5));
  t.check(d().find([6, 10], [7, 9]) < 0, 'ERASE did not take the beam away');
  // through the rock (level 3's pillar), and over the budget
  const s3 = G.start({ seed: 1, level: 3 }), d3 = s3.game.design;
  t.check(!d3.check([8, 10], [8, 12], 'beam').ok && d3.check([8, 10], [8, 12], 'beam').why === 'in the rock', 'a beam down into the pillar was not refused');
  d3.beams.push({ a: [6, 11], b: [7, 11], mat: 'beam' });
  t.check(d3.check([7, 11], [9, 11], 'beam').why === 'through the rock', `a beam straight through the pillar was not refused (${d3.check([7, 11], [9, 11], 'beam').why})`);
  const tight = new Design({ ...LEVELS[1], budget: 300 });
  t.check(tight.place([6, 8], [8, 8], 'road') && !tight.place([8, 8], [10, 8], 'road') && tight.cost() <= 300, 'a beam went in over the budget');
  t.check(!new Design(LEVELS[1]).check([6, 8], [8, 7], 'ice').ok, 'a material the level does not have went in');
}

// ── 3 · the physics ──
let crossings = 0;
for (let level = 1; level <= FINAL_LEVEL; level++) {
  const L = LEVELS[level];
  const none = cross(L, new Design(L));
  t.check(!none.ok && none.why === 'splash', `bridge ${level}: with no bridge the cart did not end in the lava (${none.why})`);
  const road = cross(L, buildOurs(new Design(L), L, (b) => b.mat === 'road'));
  t.check(!road.ok && road.snapped > 0, `bridge ${level}: a road on its own ${road.ok ? 'held' : 'failed without snapping'}`);
  const ours = cross(L, buildOurs(new Design(L), L));
  t.check(ours.ok && ours.snapped === 0, `bridge ${level}: its own bridge ${ours.ok ? `snapped ${ours.snapped} beams` : `failed (${ours.why})`}`);
  const heavy = cross(L, buildOurs(new Design(L), L), { massScale: 1.25 });
  t.check(heavy.ok, `bridge ${level}: its own bridge failed under a cart a quarter heavier (${heavy.why})`);
  // anchors never move, and a snapped beam stays snapped
  const sim = new BridgeSim(L, buildOurs(new Design(L), L, (b) => b.mat === 'road')), at = sim.joints.filter((q) => q.anchor).map((q) => [q.x, q.y]);
  let snapped = null, back = false;
  for (let i = 0; i < 20 * 120 && sim.state !== 'fail'; i++) {
    for (const e of sim.step(1 / 120)) if (e.type === 'snap' && !snapped) snapped = e.b;
    if (snapped && !snapped.broken) back = true;
  }
  t.check(sim.joints.filter((q) => q.anchor).every((q, i) => q.x === at[i][0] && q.y === at[i][1]), `bridge ${level}: an anchor moved`);
  t.check(snapped && !back, `bridge ${level}: a snapped beam came back`);
  crossings++;
}

// ── 4 · lives ──
{
  const s = G.start({ seed: 1, level: 2 }), g = s.game;
  tapBtn(s, 'go');
  t.check(g.mode === 'build', 'GO with nothing built started a crossing');
  buildOurs(g.design, g.L, (b) => b.mat === 'road');
  const before = g.design.beams.length;
  tapBtn(s, 'go');
  t.check(g.mode === 'run', 'GO did not start the crossing');
  run(s, 25, () => s.state === 'playing' && g.mode === 'build' && s.livesLost > 0);
  t.check(s.livesLost === 1 && g.mode === 'build' && g.design.beams.length === before, `a failed crossing: ${s.livesLost} lives lost, back "${g.mode}" with ${g.design.beams.length} beams (built ${before})`);
  // STOP
  tapBtn(s, 'go'); run(s, 0.5); tapBtn(s, 'go');
  t.check(g.mode === 'build' && s.livesLost === 1 && !g.sim, `STOP: "${g.mode}", ${s.livesLost} lives lost`);
}

// ── 5 · points and stars ──
{
  const at = (level, extra) => {
    const s = G.start({ seed: 1, level }), g = s.game; buildOurs(g.design, g.L);
    if (extra) for (const [a, b] of extra) g.design.place(a, b, 'beam');
    const cost = g.design.cost(); tapBtn(s, 'go'); run(s, 20, () => s.cleared > 0);
    return { s, g, cost };
  };
  const par = at(2);
  t.check(par.s.cleared === 1 && par.g.stars === 3 && par.s.score === Math.round((200 + (LEVELS[2].budget - par.cost) / 5) * 2) + 200, `bridge 2 at par: ${par.g.stars} stars, ${par.s.score} points`);
  const over = at(1, [[[6, 10], [7, 10]], [[7, 10], [8, 10]], [[8, 10], [9, 10]], [[9, 10], [10, 10]], [[7, 10], [7, 9]], [[8, 10], [8, 8]], [[9, 10], [9, 9]]]);
  t.check(over.s.cleared === 1 && over.g.stars === 1 && over.cost > over.g.par * 1.25, `bridge 1 well over par (${over.cost} for par ${over.g.par}): ${over.g.stars} stars`);
}

// ── 6 · the picture ──
{
  const CTX = new Proxy(function () {}, { get: (_, k) => (k === 'then' ? undefined : k === Symbol.toPrimitive ? () => 0 : CTX), apply: () => CTX, set: () => true });
  let frames = 0;
  const draw = (g, what) => { try { g.render(CTX); frames++; } catch (e) { t.check(false, `drawing ${what} failed: ${e.message}`); } };
  for (let level = 1; level <= FINAL_LEVEL; level++) {
    const s = G.start({ seed: 1, level }), g = s.game;
    draw(g, `bridge ${level} empty`);
    buildOurs(g.design, g.L, (b) => b.mat === 'road'); g.sel = g.L.anchors[0]; g.hover = [g.L.anchors[0][0] + 1, g.L.anchors[0][1] + 1]; draw(g, `bridge ${level} building`);
    g.drag = { a: g.L.anchors[0], b: [g.L.anchors[0][0] + 3, g.L.anchors[0][1]], moved: true }; draw(g, `bridge ${level} a refused beam`); g.drag = null;
    tapBtn(s, 'go');
    for (let i = 0; i < 12 * 120 && s.state === 'playing'; i++) { s.tick(); if (i % 30 === 0) draw(g, `bridge ${level} crossing (${g.mode})`); }
    const s2 = G.start({ seed: 1, level }), g2 = s2.game; buildOurs(g2.design, g2.L); tapBtn(s2, 'go');
    for (let i = 0; i < 12 * 120 && s2.state === 'playing'; i++) { s2.tick(); if (i % 60 === 0) draw(g2, `bridge ${level} across (${g2.mode})`); }
  }
  t.check(frames > 100, `only ${frames} frames drawn`);
}

// ── 7 · phone buttons ──
for (const level of [1, 6, 8]) {
  for (const band of [0, 220]) {
    const s = G.start({ seed: 1, level }), g = s.game;
    s.coarse = band > 0; s.bands = { top: 0, bottom: band }; g.layout();
    t.check(Object.keys(g.btn).length === g.L.mats.length + 3, `bridge ${level}: ${Object.keys(g.btn).length} buttons for ${g.L.mats.length} materials`);
    for (const [k, b] of Object.entries(g.btn)) {
      t.check(b.x >= 26 && b.x + b.w <= 480 - 26, `bridge ${level}: the ${k} button is within 26 px of the screen's side edge`);
      t.check(b.y >= g.barY && b.y + b.h <= 720 + band, `bridge ${level}: the ${k} button is off the toolbar (y ${b.y.toFixed(0)})`);
      t.check(g.hit(b.x + b.w / 2, b.y + b.h / 2) === k, `bridge ${level}: a tap on ${k} hit ${g.hit(b.x + b.w / 2, b.y + b.h / 2)}`);
    }
  }
}

// ── 9 · heavy loads ──
{
  // a loaded cart strains bridge 11 more than an empty one
  const L11 = LEVELS[11], light = cross({ ...L11, carts: [{ mass: 400 }] }, buildOurs(new Design(L11), L11)), loaded = cross(L11, buildOurs(new Design(L11), L11));
  t.check(light.ok && loaded.ok && loaded.maxStrain > light.maxStrain * 1.15, `bridge 11: the loaded cart strained it ${loaded.maxStrain.toFixed(2)}, an empty one ${light.maxStrain.toFixed(2)}`);
  // two carts: the second sets off later, keeps its distance, and the crossing waits for both
  const L12 = LEVELS[12], sim = new BridgeSim(L12, buildOurs(new Design(L12), L12));
  t.check(sim.carts.length === 2 && cartsOf(L12)[1].x >= 0, `bridge 12: ${sim.carts.length} carts, the second starting at ${cartsOf(L12)[1].x}`);
  let moved1 = null, moved2 = null, close = 9, firstAcross = null, done = null;
  for (let i = 0; i < 30 * 120 && !done; i++) {
    for (const e of sim.step(1 / 120)) if (e.type === 'across' || e.type === 'splash' || e.type === 'stuck') done = e.type;
    const [a, b] = sim.carts;
    if (moved1 == null && a.wheels[0].x > cartsOf(L12)[0].x + 0.05) moved1 = sim.t;
    if (moved2 == null && b.wheels[0].x > cartsOf(L12)[1].x + 0.05) moved2 = sim.t;
    close = Math.min(close, Math.min(a.wheels[0].x, a.wheels[1].x) - Math.max(b.wheels[0].x, b.wheels[1].x));
    if (firstAcross == null && Math.min(a.wheels[0].x, a.wheels[1].x) > L12.flagX) firstAcross = { t: sim.t, state: sim.state };
  }
  t.check(done === 'across', `bridge 12: two carts on our own bridge: ${done}`);
  t.check(moved1 != null && moved2 != null && moved2 - moved1 > 1, `bridge 12: the carts set off at ${moved1?.toFixed(2)} and ${moved2?.toFixed(2)} s`);
  t.check(close > 0.5, `bridge 12: the second cart came within ${close.toFixed(2)} m of the first`);
  t.check(firstAcross && firstAcross.state === 'cross', 'bridge 12: the crossing ended when only the first cart was across');
  t.check(Math.min(...sim.carts[0].wheels.map((w) => w.x)) > L12.flagX + 1, 'bridge 12: the first cart did not drive on past the flag to make room');
}

// ── 10 · polish ──
{
  // the beams that broke are marked after a failed crossing
  const s = G.start({ seed: 1, level: 2 }), g = s.game;
  buildOurs(g.design, g.L, (b) => b.mat === 'road'); tapBtn(s, 'go');
  run(s, 25, () => s.state === 'playing' && g.mode === 'build' && s.livesLost > 0);
  t.check(g.lastBroken.length > 0 && g.lastBroken.every((q) => g.design.find(q.a, q.b) >= 0 && g.design.beams[g.design.find(q.a, q.b)].mat === 'road'), `bridge 2: after the road snapped, ${g.lastBroken.length} beams marked`);
  // badges
  const badges = (level, build, goes = 1) => {
    const s2 = G.start({ seed: 1, level }), g2 = s2.game, got = [];
    s2.unlock = (id) => got.push(id);
    build(g2);
    for (let k = 1; k < goes; k++) { tapBtn(s2, 'go'); s2.tick(); tapBtn(s2, 'go'); }   // (GO, then STOP straight away: a try that did not cross)
    tapBtn(s2, 'go'); run(s2, 25, () => s2.cleared > 0);
    return { got, g: g2 };
  };
  const ours = (g2) => buildOurs(g2.design, g2.L);
  t.check(badges(3, ours).got.includes('firsttry'), 'bridge 3 crossed with the first GO: no First Try');
  t.check(!badges(1, ours).got.includes('firsttry'), 'bridge 1 gave First Try');
  t.check(!badges(3, (g2) => { buildOurs(g2.design, g2.L); }, 2).got.includes('firsttry'), 'a second GO still gave First Try');
  t.check(badges(8, ours).got.includes('ropewalker') && !badges(9, ours).got.includes('ropewalker'), 'Rope Walker went to the wrong bridges (six ropes on 8, four on 9)');
  { const s3 = G.start({ seed: 1, level: 1 }), g3 = s3.game, got = []; s3.unlock = (id) => got.push(id); g3.reset();
    for (let level = 1; level <= 5; level++) { g3.startLevel(level); s3.level = level; buildOurs(g3.design, g3.L); tapBtn(s3, 'go'); run(s3, 25, () => g3.mode === 'done'); }
    t.check(got.includes('master') && got.filter((x) => x === 'thrifty').length === 5, `five bridges at par did not give Master Builder (${got.join(', ')})`); }
}

// ── 8 · ice and rope ──
{
  const L7 = LEVELS[7];
  t.check(meltRate(L7, L7.lava - HEAT) === 0 && meltRate(L7, L7.lava - HEAT - 3) === 0 && Math.abs(meltRate(L7, L7.lava) - MELT) < 1e-12 && Math.abs(meltRate(L7, L7.lava - HEAT / 2) - MELT / 2) < 1e-12, 'ice melts at the wrong rate for its height');
  // ice high up never melts (bridge 6's own); ice under bridge 7's road melts at its rate and snaps
  const hi = new BridgeSim(LEVELS[6], buildOurs(new Design(LEVELS[6]), LEVELS[6]));
  for (let i = 0; i < 4 * 120; i++) hi.step(1 / 120);
  t.check(hi.beams.every((b) => b.melt === 0), 'ice high above the lava melted');
  const low = new Design({ ...L7, budget: 1e9 });
  low.place([4, 11], [6, 11], 'road'); low.place([6, 11], [8, 11], 'road'); low.place([8, 11], [10, 11], 'road'); low.place([10, 11], [12, 11], 'road');
  for (const [a, b] of [[[4, 13], [5, 12]], [[4, 11], [5, 12]], [[5, 12], [6, 11]], [[6, 11], [7, 12]], [[7, 12], [8, 11]], [[8, 11], [9, 12]], [[9, 12], [10, 11]], [[10, 11], [11, 12]], [[11, 12], [12, 11]], [[12, 13], [11, 12]], [[5, 12], [7, 12]], [[7, 12], [9, 12]], [[9, 12], [11, 12]]]) low.place(a, b, 'ice');
  const sim = new BridgeSim(L7, low), b0 = sim.beams.find((b) => b.mat === 'ice');
  sim.step(1 / 120); const m1 = b0.melt; for (let i = 0; i < 119; i++) sim.step(1 / 120);
  const want = meltRate(L7, (sim.joints[b0.i].y + sim.joints[b0.j].y) / 2);
  t.check(m1 > 0 && Math.abs(b0.melt - want) < want * 0.1, `bridge 7: ice under the road melted ${b0.melt.toFixed(3)} in a second (its rate is ${want.toFixed(3)})`);
  const r = cross(L7, low);
  t.check(!r.ok && r.snapped > 0, `bridge 7: ice under the road near the lava ${r.ok ? 'held' : 'failed without snapping'}`);
  // a rope: up to 4.5 m; it only pulls; pushed, it goes slack
  const d8 = new Design(LEVELS[8]);
  t.check(d8.check([6, 4], [5, 8], 'rope').ok && !d8.check([6, 4], [5, 8], 'beam').ok && maxLen('rope') === 4.5 && maxLen('beam') === MAX_LEN, 'a 4.1 m rope or strut was judged wrongly');
  const L9 = LEVELS[9], up = new Design(L9); up.place([8, 11], [8, 9], 'rope');
  const us = new BridgeSim(L9, up); for (let i = 0; i < 60; i++) us.step(1 / 120);
  const top = us.joints.find((q) => !q.anchor);
  t.check(us.beams[0].slack && us.beams[0].force === 0 && top.y > 9.3, `a rope standing up from an anchor held its end up (slack ${us.beams[0].slack}, force ${us.beams[0].force}, end at ${top.y.toFixed(2)})`);
  const s8 = new BridgeSim(LEVELS[8], buildOurs(new Design(LEVELS[8]), LEVELS[8]));
  let pushed = 0; for (let i = 0; i < 12 * 120 && s8.state !== 'across'; i++) { s8.step(1 / 120); for (const b of s8.beams) if (b.mat === 'rope' && b.force < 0) pushed++; }
  t.check(pushed === 0 && s8.state === 'across', `bridge 8: its ropes pushed ${pushed} times (or the cart did not get across: ${s8.state})`);
}

t.done(`${runs} bridges finished after a real mistake (a road on its own, then the rest); beams start from joints, stay short, keep out of the rock and inside the budget; ERASE, UNDO and tap-tap building work; with no bridge or a road alone the cart ends in the lava, every level's own bridge crosses (${crossings} levels, a heavier cart too), anchors never move and snapped beams stay snapped; a failed crossing costs one life and keeps the bridge, STOP costs none; stars and points add up; every frame draws; phone buttons sit clear of the edges; ice melts near the lava and snaps, ropes only pull; loaded carts weigh more, and two carts keep their distance and both have to get across; broken beams are marked, and the badges come when they should`);
